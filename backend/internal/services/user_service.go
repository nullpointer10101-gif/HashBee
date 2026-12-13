package services

import (
	"context"
	"fmt"
	"math"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"hashbee/internal/models"
)

type SettingsService struct {
	db *pgxpool.Pool
}

func NewSettingsService(db *pgxpool.Pool) *SettingsService {
	return &SettingsService{db: db}
}

func (s *SettingsService) Get(ctx context.Context, key string) (string, error) {
	var value string
	err := s.db.QueryRow(ctx, `SELECT value FROM settings WHERE key = $1`, key).Scan(&value)
	if err != nil {
		return "", err
	}
	return value, nil
}

func (s *SettingsService) GetFloat(ctx context.Context, key string, defaultVal float64) float64 {
	v, err := s.Get(ctx, key)
	if err != nil {
		return defaultVal
	}
	f, err := strconv.ParseFloat(v, 64)
	if err != nil {
		return defaultVal
	}
	return f
}

func (s *SettingsService) GetInt(ctx context.Context, key string, defaultVal int) int {
	v, err := s.Get(ctx, key)
	if err != nil {
		return defaultVal
	}
	i, err := strconv.Atoi(v)
	if err != nil {
		return defaultVal
	}
	return i
}

func (s *SettingsService) GetBool(ctx context.Context, key string, defaultVal bool) bool {
	v, err := s.Get(ctx, key)
	if err != nil {
		return defaultVal
	}
	b, err := strconv.ParseBool(v)
	if err != nil {
		return defaultVal
	}
	return b
}

func (s *SettingsService) GetString(ctx context.Context, key string, defaultVal string) string {
	v, err := s.Get(ctx, key)
	if err != nil || v == "" {
		return defaultVal
	}
	return v
}

func (s *SettingsService) Set(ctx context.Context, key, value string) error {
	_, err := s.db.Exec(ctx,
		`INSERT INTO settings (key, value, updated_at) VALUES ($1, $2, NOW())
		 ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()`,
		key, value)
	return err
}

func (s *SettingsService) GetAll(ctx context.Context) ([]models.Setting, error) {
	rows, err := s.db.Query(ctx, `SELECT key, value, description, updated_at FROM settings ORDER BY key`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var settings []models.Setting
	for rows.Next() {
		var s models.Setting
		if err := rows.Scan(&s.Key, &s.Value, &s.Description, &s.UpdatedAt); err != nil {
			return nil, err
		}
		settings = append(settings, s)
	}
	return settings, nil
}

// ============================================================
// USER SERVICE
// ============================================================

type UserService struct {
	db       *pgxpool.Pool
	settings *SettingsService
}

func NewUserService(db *pgxpool.Pool, settings *SettingsService) *UserService {
	return &UserService{db: db, settings: settings}
}

func (s *UserService) GetDB() *pgxpool.Pool {
	return s.db
}

// GetOrCreate finds or creates a user from Telegram auth data
func (s *UserService) GetOrCreate(ctx context.Context, telegramID int64, username, firstName, language string, referrerTelegramID *int64) (*models.User, bool, error) {
	// Try to find existing user
	user, err := s.GetByTelegramID(ctx, telegramID)
	if err == nil {
		if user.OptedOutNotifications {
			go func() {
				c, cancel := context.WithTimeout(context.Background(), 5*time.Second)
				defer cancel()
				_ = s.ResetOptedOutByTelegramID(c, telegramID)
			}()
			user.OptedOutNotifications = false
		}
		return user, false, nil
	}
	if err != pgx.ErrNoRows {
		return nil, false, fmt.Errorf("error looking up user: %w", err)
	}

	// Create new user
	baseBP := s.settings.GetFloat(ctx, "base_bp", 50.0)
	welcomeBonus := s.settings.GetFloat(ctx, "welcome_bonus_bp", 5.0)

	bp := baseBP
	var referrerID *uuid.UUID

	// Resolve referrer
	if referrerTelegramID != nil && *referrerTelegramID != telegramID {
		referrer, err := s.GetByTelegramID(ctx, *referrerTelegramID)
		if err == nil {
			referrerID = &referrer.ID
			bp += welcomeBonus
		}
	}

	newUser := &models.User{
		ID:            uuid.New(),
		TelegramID:    telegramID,
		Username:      username,
		FirstName:     firstName,
		Language:      language,
		ReferrerID:    referrerID,
		BP:            bp,
		HoneyBalance:  0,
		SpinBalance:   1, // 1 free signup spin
		LastCollectAt: time.Now(),
		Status:        models.UserStatusActive,
	}

	tx, err := s.db.Begin(ctx)
	if err != nil {
		return nil, false, err
	}
	defer tx.Rollback(ctx)

	_, err = tx.Exec(ctx,
		`INSERT INTO users (id, telegram_id, username, first_name, language, referrer_id, bp, honey_balance, spin_balance, last_collect_at, status, created_at, updated_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())`,
		newUser.ID, newUser.TelegramID, newUser.Username, newUser.FirstName,
		newUser.Language, newUser.ReferrerID, newUser.BP, newUser.HoneyBalance,
		newUser.SpinBalance, newUser.LastCollectAt, newUser.Status)
	if err != nil {
		return nil, false, fmt.Errorf("failed to create user: %w", err)
	}

	// Create referral chain (up to 3 levels). Note: Free spins are NOT awarded on bot start, only when referee opens mini app.
	if referrerID != nil {
		if err := s.createReferralChain(ctx, tx, newUser.ID, *referrerID); err != nil {
			return nil, false, fmt.Errorf("failed to create referral chain: %w", err)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, false, err
	}

	return newUser, true, nil
}

func (s *UserService) createReferralChain(ctx context.Context, tx pgx.Tx, newUserID, directReferrerID uuid.UUID) error {
	// Level 1: direct referrer (spin_reward_paid is false until referee launches mini app)
	_, err := tx.Exec(ctx,
		`INSERT INTO referrals (id, referrer_id, referred_id, level, status, reward_paid, spin_reward_paid, created_at)
		 VALUES ($1, $2, $3, 1, 'pending', false, false, NOW())
		 ON CONFLICT (referred_id) DO NOTHING`,
		uuid.New(), directReferrerID, newUserID)
	if err != nil {
		return err
	}

	// Level 2: referrer's referrer
	var l2ReferrerID *uuid.UUID
	err = tx.QueryRow(ctx, `SELECT referrer_id FROM users WHERE id = $1`, directReferrerID).Scan(&l2ReferrerID)
	if err != nil || l2ReferrerID == nil {
		return nil
	}
	_, err = tx.Exec(ctx,
		`INSERT INTO referrals (id, referrer_id, referred_id, level, status, created_at)
		 VALUES ($1, $2, $3, 2, 'pending', NOW())
		 ON CONFLICT DO NOTHING`,
		uuid.New(), *l2ReferrerID, newUserID)
	if err != nil {
		return err
	}

	// Level 3: level 2 referrer's referrer
	var l3ReferrerID *uuid.UUID
	err = tx.QueryRow(ctx, `SELECT referrer_id FROM users WHERE id = $1`, *l2ReferrerID).Scan(&l3ReferrerID)
	if err != nil || l3ReferrerID == nil {
		return nil
	}
	_, err = tx.Exec(ctx,
		`INSERT INTO referrals (id, referrer_id, referred_id, level, status, created_at)
		 VALUES ($1, $2, $3, 3, 'pending', NOW())
		 ON CONFLICT DO NOTHING`,
		uuid.New(), *l3ReferrerID, newUserID)
	return err
}

func (s *UserService) GetByTelegramID(ctx context.Context, telegramID int64) (*models.User, error) {
	var u models.User
	err := s.db.QueryRow(ctx,
		`SELECT id, telegram_id, username, first_name, language, referrer_id, bp, honey_balance, spin_balance,
		        last_collect_at, streak_count, last_checkin_at, status, has_collected,
		        has_completed_mission, last_hive_full_notified_at, opted_out_notifications, created_at, updated_at
		 FROM users WHERE telegram_id = $1`, telegramID).
		Scan(&u.ID, &u.TelegramID, &u.Username, &u.FirstName, &u.Language, &u.ReferrerID,
			&u.BP, &u.HoneyBalance, &u.SpinBalance, &u.LastCollectAt, &u.StreakCount, &u.LastCheckinAt,
			&u.Status, &u.HasCollected, &u.HasCompletedMission, &u.LastHiveFullNotifiedAt,
			&u.OptedOutNotifications, &u.CreatedAt, &u.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return &u, nil
}

func (s *UserService) GetByID(ctx context.Context, id uuid.UUID) (*models.User, error) {
	var u models.User
	err := s.db.QueryRow(ctx,
		`SELECT id, telegram_id, username, first_name, language, referrer_id, bp, honey_balance, spin_balance,
		        last_collect_at, streak_count, last_checkin_at, status, has_collected,
		        has_completed_mission, last_hive_full_notified_at, opted_out_notifications, created_at, updated_at
		 FROM users WHERE id = $1`, id).
		Scan(&u.ID, &u.TelegramID, &u.Username, &u.FirstName, &u.Language, &u.ReferrerID,
			&u.BP, &u.HoneyBalance, &u.SpinBalance, &u.LastCollectAt, &u.StreakCount, &u.LastCheckinAt,
			&u.Status, &u.HasCollected, &u.HasCompletedMission, &u.LastHiveFullNotifiedAt,
			&u.OptedOutNotifications, &u.CreatedAt, &u.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return &u, nil
}

// ComputeHiveStatus calculates current pending honey (server-side only)
func (s *UserService) ComputeHiveStatus(ctx context.Context, user *models.User) models.HiveStatus {
	capHours := s.settings.GetFloat(ctx, "hive_cap_hours", 87600.0)

	now := time.Now()
	elapsed := now.Sub(user.LastCollectAt).Seconds()
	capSeconds := capHours * 3600

	isFull := elapsed >= capSeconds
	if isFull {
		elapsed = capSeconds
	}

	// Rate: 100 GHS = 0.05 per day (0.50 per 1,000 GHS) => 0.0005 / 86400 per GHS per second
	earningPerSecond := (user.BP * 0.0005) / 86400.0
	pendingHoney := earningPerSecond * elapsed

	var capReachedAt *time.Time
	if isFull {
		t := user.LastCollectAt.Add(time.Duration(capSeconds) * time.Second)
		capReachedAt = &t
	}

	return models.HiveStatus{
		PendingHoney:        math.Round(pendingHoney*1e8) / 1e8,
		EarningRate:         earningPerSecond,
		CapReachedAt:        capReachedAt,
		IsFull:              isFull,
		CapHours:            capHours,
		SecondsSinceCollect: elapsed,
	}
}

// CollectHoney moves pending hive into honey balance
func (s *UserService) CollectHoney(ctx context.Context, userID uuid.UUID, idempotencyKey string) (*models.User, float64, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback(ctx)

	// Check idempotency
	var existingTx string
	err = tx.QueryRow(ctx, `SELECT id FROM transactions WHERE idempotency_key = $1`, idempotencyKey).Scan(&existingTx)
	if err == nil {
		// Already processed
		tx.Rollback(ctx)
		user, err := s.GetByID(ctx, userID)
		return user, 0, err
	}

	// Lock user row
	var u models.User
	err = tx.QueryRow(ctx,
		`SELECT id, telegram_id, username, first_name, language, referrer_id, bp, honey_balance, spin_balance,
		        last_collect_at, streak_count, last_checkin_at, status, has_collected,
		        has_completed_mission, last_hive_full_notified_at, opted_out_notifications, created_at, updated_at
		 FROM users WHERE id = $1 FOR UPDATE`, userID).
		Scan(&u.ID, &u.TelegramID, &u.Username, &u.FirstName, &u.Language, &u.ReferrerID,
			&u.BP, &u.HoneyBalance, &u.SpinBalance, &u.LastCollectAt, &u.StreakCount, &u.LastCheckinAt,
			&u.Status, &u.HasCollected, &u.HasCompletedMission, &u.LastHiveFullNotifiedAt,
			&u.OptedOutNotifications, &u.CreatedAt, &u.UpdatedAt)
	if err != nil {
		return nil, 0, fmt.Errorf("user not found: %w", err)
	}

	if u.Status == models.UserStatusBanned {
		return nil, 0, fmt.Errorf("account is banned")
	}

	// Compute pending honey
	capHours := s.settings.GetFloat(ctx, "hive_cap_hours", 87600.0)

	now := time.Now()
	elapsed := now.Sub(u.LastCollectAt).Seconds()
	capSeconds := capHours * 3600
	if elapsed > capSeconds {
		elapsed = capSeconds
	}

	// Rate: 100 GHS = 0.05 per day (0.50 per 1,000 GHS) => 0.0005 / 86400 per GHS per second
	earningPerSecond := (u.BP * 0.0005) / 86400.0
	pendingHoney := math.Round(earningPerSecond*elapsed*1e8) / 1e8

	if pendingHoney < 0.0099 {
		tx.Rollback(ctx)
		return nil, 0, fmt.Errorf("minimum claim amount is 0.01")
	}

	newBalance := u.HoneyBalance + pendingHoney

	// Update user
	_, err = tx.Exec(ctx,
		`UPDATE users SET honey_balance = $1, last_collect_at = $2, has_collected = true, updated_at = NOW()
		 WHERE id = $3`,
		newBalance, now, userID)
	if err != nil {
		return nil, 0, err
	}

	// Record transaction
	_, err = tx.Exec(ctx,
		`INSERT INTO transactions (id, user_id, type, amount, currency, idempotency_key, description, created_at)
		 VALUES ($1, $2, $3, $4, 'HONEY', $5, 'Collect Honey from Hive', NOW())`,
		uuid.New(), userID, models.TxTypeCollect, pendingHoney, idempotencyKey)
	if err != nil {
		return nil, 0, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, 0, err
	}

	// Check if referral should be activated
	u.HoneyBalance = newBalance
	u.LastCollectAt = now
	u.HasCollected = true

	return &u, pendingHoney, nil
}

// DailyCheckin handles the daily check-in streak
func (s *UserService) DailyCheckin(ctx context.Context, userID uuid.UUID) (float64, int, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return 0, 0, err
	}
	defer tx.Rollback(ctx)

	var u models.User
	err = tx.QueryRow(ctx,
		`SELECT id, streak_count, last_checkin_at, bp, status FROM users WHERE id = $1 FOR UPDATE`, userID).
		Scan(&u.ID, &u.StreakCount, &u.LastCheckinAt, &u.BP, &u.Status)
	if err != nil {
		return 0, 0, err
	}

	now := time.Now()

	// Enforce strict 24-hour interval between daily check-ins
	if u.LastCheckinAt != nil {
		timeSince := now.Sub(*u.LastCheckinAt)
		if timeSince < 24*time.Hour {
			rem := 24*time.Hour - timeSince
			hrs := int(rem.Hours())
			mins := int(rem.Minutes()) % 60
			secs := int(rem.Seconds()) % 60
			return 0, u.StreakCount, fmt.Errorf("next check-in available in %02dh %02dm %02ds", hrs, mins, secs)
		}
	}

	// Check if streak is maintained (within 24h to 48h)
	newStreak := 1
	if u.LastCheckinAt != nil {
		timeSince := now.Sub(*u.LastCheckinAt)
		if timeSince <= 48*time.Hour {
			newStreak = u.StreakCount + 1
			if newStreak > 7 {
				newStreak = 1 // Reset after day 7
			}
		}
	}

	// Get reward for this streak day
	rewardsStr := s.settings.GetBoolStr(ctx, "checkin_streak_rewards", "1,2,3,5,7,10,15")
	rewards := parseCheckinRewards(rewardsStr)
	rewardIdx := newStreak - 1
	if rewardIdx >= len(rewards) {
		rewardIdx = len(rewards) - 1
	}
	rewardBP := rewards[rewardIdx]

	// Update user
	_, err = tx.Exec(ctx,
		`UPDATE users SET streak_count = $1, last_checkin_at = $2, bp = bp + $3, updated_at = NOW()
		 WHERE id = $4`,
		newStreak, now, rewardBP, userID)
	if err != nil {
		return 0, 0, err
	}

	// Record transaction
	_, err = tx.Exec(ctx,
		`INSERT INTO transactions (id, user_id, type, amount, currency, description, created_at)
		 VALUES ($1, $2, $3, $4, 'BP', 'Daily check-in streak bonus', NOW())`,
		uuid.New(), userID, models.TxTypeCheckinReward, rewardBP)
	if err != nil {
		return 0, 0, err
	}

	if err := tx.Commit(ctx); err != nil {
		return 0, 0, err
	}

	return rewardBP, newStreak, nil
}

// RewardAdWatch validates and credits +0.5 GHS mining power for watching a rewarded ad
func (s *UserService) RewardAdWatch(ctx context.Context, userID uuid.UUID, provider string, optionIndex int, durationSeconds float64) (float64, float64, error) {
	if optionIndex < 0 || optionIndex > 2 {
		return 0, 0, fmt.Errorf("invalid booster task tier")
	}

	// 1. Minimum 10-Second Ad Playback Verification
	if durationSeconds < 9.5 {
		return 0, 0, fmt.Errorf("video playback was too short (minimum 10 seconds required to earn +0.50 GHS)")
	}

	// 2. Anti-spam duration cooldown: ensure at least 7 seconds between completed ad rewards
	var lastAdTime *time.Time
	_ = s.db.QueryRow(ctx,
		`SELECT created_at FROM transactions WHERE user_id = $1 AND type = 'ad_reward' ORDER BY created_at DESC LIMIT 1`,
		userID).Scan(&lastAdTime)
	if lastAdTime != nil && time.Since(*lastAdTime) < 7*time.Second {
		remaining := int((7*time.Second - time.Since(*lastAdTime)).Seconds())
		if remaining <= 0 {
			remaining = 1
		}
		return 0, 0, fmt.Errorf("ad cooldown active: please wait %d seconds before watching another ad", remaining)
	}

	// 2. Per-option limit: max 15 ad rewards per tier in 24 hours (3 tiers * 15 = 45, above 35 global cap)
	optionPattern := fmt.Sprintf("%%Option %d%%", optionIndex+1)
	var optionCount int
	_ = s.db.QueryRow(ctx,
		`SELECT COUNT(*) FROM transactions WHERE user_id = $1 AND type = 'ad_reward' AND description ILIKE $2 AND created_at >= NOW() - INTERVAL '24 hours'`,
		userID, optionPattern).Scan(&optionCount)
	if optionCount >= 15 {
		return 0, 0, fmt.Errorf("tier %d limit reached (15/15 watches completed). Please choose another tier or wait for 24h reset!", optionIndex+1)
	}

	// 3. Daily global limit: max 35 ad rewards per 24 hours
	var todayCount int
	_ = s.db.QueryRow(ctx,
		`SELECT COUNT(*) FROM transactions WHERE user_id = $1 AND type = 'ad_reward' AND created_at >= NOW() - INTERVAL '24 hours'`,
		userID).Scan(&todayCount)
	if todayCount >= 35 {
		return 0, 0, fmt.Errorf("daily ad watch limit reached (35/35 watches completed today). Please come back tomorrow!")
	}

	powerGained := 0.05 // +0.05 GHS per watch (reduced sustainable rate)

	tx, err := s.db.Begin(ctx)
	if err != nil {
		return 0, 0, err
	}
	defer tx.Rollback(ctx)

	var currentBP float64
	err = tx.QueryRow(ctx, `SELECT bp FROM users WHERE id = $1 FOR UPDATE`, userID).Scan(&currentBP)
	if err != nil {
		return 0, 0, fmt.Errorf("user not found")
	}

	newBP := currentBP + powerGained

	// Update user BP (+0.05 GHS), energy (+250 kWh) and gold (+50 Gold)
	_, err = tx.Exec(ctx, `UPDATE users SET bp = $1, energy_kwh = COALESCE(energy_kwh, 0) + 250, gold_stash = COALESCE(gold_stash, 0) + 50, updated_at = NOW() WHERE id = $2`, newBP, userID)
	if err != nil {
		return 0, 0, err
	}

	// Record transaction
	providerName := "AdExium"
	if strings.EqualFold(provider, "miniads") {
		providerName = "MiniAds"
	} else if strings.EqualFold(provider, "gigapub") {
		providerName = "GigaPub"
	} else if strings.EqualFold(provider, "adsgram") {
		providerName = "Adsgram"
	}
	desc := fmt.Sprintf("Watched %s Ad (Option %d) - +0.50 GHS Mining Power", providerName, optionIndex+1)
	idempKey := fmt.Sprintf("ad_reward_%s_%d", userID, time.Now().UnixNano())
	_, err = tx.Exec(ctx,
		`INSERT INTO transactions (id, user_id, type, amount, currency, idempotency_key, description, created_at)
		 VALUES ($1, $2, 'ad_reward', $3, 'BP', $4, $5, NOW())`,
		uuid.New(), userID, powerGained, idempKey, desc)
	if err != nil {
		return 0, 0, err
	}

	if err := tx.Commit(ctx); err != nil {
		return 0, 0, err
	}

	return powerGained, newBP, nil
}

func (s *SettingsService) GetBoolStr(ctx context.Context, key, defaultVal string) string {
	v, err := s.Get(ctx, key)
	if err != nil {
		return defaultVal
	}
	return v
}

func parseCheckinRewards(s string) []float64 {
	parts := strings.Split(s, ",")
	rewards := make([]float64, 0, len(parts))
	for _, p := range parts {
		f, err := strconv.ParseFloat(strings.TrimSpace(p), 64)
		if err == nil {
			rewards = append(rewards, f)
		}
	}
	if len(rewards) == 0 {
		return []float64{1, 2, 3, 5, 7, 10, 15}
	}
	return rewards
}

// GetUserProfile builds a full profile with live hive status
func (s *UserService) GetUserProfile(ctx context.Context, user *models.User) *models.UserProfile {
	hive := s.ComputeHiveStatus(ctx, user)

	var oneTimeGranted bool
	_ = s.db.QueryRow(ctx, `SELECT COALESCE(one_time_withdrawal_granted, false) FROM users WHERE id = $1`, user.ID).Scan(&oneTimeGranted)

	var plansPurchased int
	_ = s.db.QueryRow(ctx, `
		SELECT (
			(SELECT COUNT(*) FROM user_plans WHERE user_id = $1 AND cost_gram >= 5.0) +
			(SELECT COUNT(*) FROM user_crew WHERE user_id = $1 AND cost_usd >= 5.0 AND count >= 1) +
			(SELECT COUNT(*) FROM transactions WHERE user_id = $1 AND type IN ('crew_purchase', 'plan_purchase') AND amount >= 5.0)
		)
	`, user.ID).Scan(&plansPurchased)

	var friendPlansPurchased int
	if !oneTimeGranted && plansPurchased == 0 {
		_ = s.db.QueryRow(ctx, `
			SELECT COUNT(DISTINCT r.referred_id) FROM referrals r
			WHERE r.referrer_id = $1
			  AND (
				EXISTS (SELECT 1 FROM user_plans up WHERE up.user_id = r.referred_id)
				OR EXISTS (SELECT 1 FROM transactions t WHERE t.user_id = r.referred_id AND t.type = 'plan_purchase')
			  )
		`, user.ID).Scan(&friendPlansPurchased)
	}

	var activePlans int
	_ = s.db.QueryRow(ctx, `
		SELECT COUNT(*) FROM user_plans WHERE user_id = $1 AND status = 'active'
	`, user.ID).Scan(&activePlans)

	var completedPlans int
	_ = s.db.QueryRow(ctx, `
		SELECT COUNT(*) FROM user_plans WHERE user_id = $1 AND status = 'claimed'
	`, user.ID).Scan(&completedPlans)

	var validInvites int
	_ = s.db.QueryRow(ctx, `
		SELECT COALESCE(GREATEST(
			(SELECT COUNT(*) FROM referrals WHERE referrer_id = $1),
			(SELECT COUNT(*) FROM users WHERE referrer_id = $1)
		), 0)
	`, user.ID).Scan(&validInvites)

	var walletAddr, walletNet *string
	var walletBalance float64
	_ = s.db.QueryRow(ctx, `SELECT wallet_address, wallet_network, COALESCE(wallet_balance, 0) FROM users WHERE id = $1`, user.ID).Scan(&walletAddr, &walletNet, &walletBalance)
	wAddr := ""
	if walletAddr != nil {
		wAddr = *walletAddr
	}
	wNet := ""
	if walletNet != nil {
		wNet = *walletNet
	}

	has5GramMiner := plansPurchased >= 1
	canWithdraw := (oneTimeGranted || has5GramMiner)

	return &models.UserProfile{
		ID:                       user.ID,
		TelegramID:               user.TelegramID,
		Username:                 user.Username,
		FirstName:                user.FirstName,
		BP:                       user.BP,
		HoneyBalance:             user.HoneyBalance,
		WalletBalance:            walletBalance,
		Has5GramMiner:            has5GramMiner,
		SpinBalance:              user.SpinBalance,
		Hive:                     hive,
		StreakCount:              user.StreakCount,
		Status:                   user.Status,
		LastCollectAt:            user.LastCollectAt,
		CreatedAt:                user.CreatedAt,
		ReferralCount:            validInvites,
		PlansActiveCount:         activePlans,
		PlansCompletedCount:      completedPlans,
		CratesOpenedCount:        plansPurchased,
		FriendCratesOpenedCount:  friendPlansPurchased,
		CanWithdrawLifetime:      canWithdraw,
		OneTimeWithdrawalGranted: oneTimeGranted,
		WalletAddress:            wAddr,
		WalletNetwork:            wNet,
	}
}

// UpdateWallet validates and associates a user's personal withdrawal wallet address
func (s *UserService) UpdateWallet(ctx context.Context, userID uuid.UUID, walletAddress, walletNetwork string) error {
	trimmed := strings.TrimSpace(walletAddress)
	net := strings.ToUpper(strings.TrimSpace(walletNetwork))

	// Validate address format per blockchain
	if net == "TRX" || net == "TRON" {
		if !strings.HasPrefix(trimmed, "T") || len(trimmed) < 24 || len(trimmed) > 42 {
			return fmt.Errorf("invalid TRON address format: must start with 'T' (34 characters)")
		}
	} else if net == "TON" || net == "GRAM" || net == "USDT" {
		if (!strings.HasPrefix(trimmed, "UQ") && !strings.HasPrefix(trimmed, "EQ") && !strings.HasPrefix(trimmed, "0:")) || len(trimmed) < 24 {
			return fmt.Errorf("invalid TON address format: must start with UQ, EQ, or 0:")
		}
	} else {
		return fmt.Errorf("unsupported wallet network: %s", walletNetwork)
	}

	_, err := s.db.Exec(ctx, `
		UPDATE users 
		SET wallet_address = $1, wallet_network = $2, updated_at = NOW() 
		WHERE id = $3
	`, trimmed, net, userID)
	return err
}

// GetTransactionHistory returns paginated transaction history for a user
func (s *UserService) GetTransactionHistory(ctx context.Context, userID uuid.UUID, limit, offset int) ([]models.Transaction, error) {
	rows, err := s.db.Query(ctx,
		`SELECT id, user_id, type, amount, currency, ref_id, ref_type, idempotency_key, description, created_at
		 FROM transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
		userID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var txs []models.Transaction
	for rows.Next() {
		var t models.Transaction
		if err := rows.Scan(&t.ID, &t.UserID, &t.Type, &t.Amount, &t.Currency, &t.RefID, &t.RefType, &t.IdempotencyKey, &t.Description, &t.CreatedAt); err != nil {
			return nil, err
		}
		txs = append(txs, t)
	}
	return txs, nil
}

// AdminGetUsers returns paginated users for admin panel with dynamic sorting across entire database
func (s *UserService) AdminGetUsers(ctx context.Context, search string, status string, sortBy string, limit, offset int) ([]models.User, int, error) {
	whereClause := "WHERE 1=1"
	args := []interface{}{}
	argIdx := 1

	if search != "" {
		whereClause += fmt.Sprintf(" AND (u.username ILIKE $%d OR u.first_name ILIKE $%d OR CAST(u.telegram_id AS TEXT) LIKE $%d)", argIdx, argIdx, argIdx)
		args = append(args, "%"+search+"%")
		argIdx++
	}
	if status != "" {
		whereClause += fmt.Sprintf(" AND u.status = $%d", argIdx)
		args = append(args, status)
		argIdx++
	}

	var total int
	err := s.db.QueryRow(ctx, fmt.Sprintf("SELECT COUNT(*) FROM users u %s", whereClause), args...).Scan(&total)
	if err != nil {
		return nil, 0, err
	}

	orderClause := "u.created_at DESC"
	switch sortBy {
	case "created_asc":
		orderClause = "u.created_at ASC"
	case "ghs_desc":
		orderClause = "u.bp DESC, u.created_at DESC"
	case "ghs_asc":
		orderClause = "u.bp ASC, u.created_at DESC"
	case "balance_desc":
		orderClause = "u.honey_balance DESC, u.created_at DESC"
	case "referrals_desc":
		orderClause = "referral_count DESC, u.bp DESC, u.created_at DESC"
	case "deposit_desc":
		orderClause = "total_deposited DESC, u.created_at DESC"
	default:
		orderClause = "u.created_at DESC"
	}

	args = append(args, limit, offset)
	query := fmt.Sprintf(`SELECT u.id, u.telegram_id, u.username, u.first_name, u.language, u.referrer_id, u.bp, u.honey_balance, u.spin_balance,
		        u.last_collect_at, u.streak_count, u.last_checkin_at, u.status, u.has_collected,
		        u.has_completed_mission, u.last_hive_full_notified_at, u.opted_out_notifications, u.created_at, u.updated_at,
		        COALESCE(GREATEST(
		            (SELECT COUNT(*) FROM referrals r WHERE r.referrer_id = u.id AND r.level = 1),
		            (SELECT COUNT(*) FROM users r2 WHERE r2.referrer_id = u.id)
		        ), 0) AS referral_count,
		        COALESCE((
		            SELECT SUM(t.amount) FROM transactions t
		            WHERE t.user_id = u.id
		              AND t.type IN ('deposit', 'deposit_balance', 'plan_purchase', 'campaign_payment')
		              AND UPPER(t.currency) IN ('GRAM', 'TON', 'USDT')
		        ), 0) AS total_deposited
		 FROM users u %s ORDER BY %s LIMIT $%d OFFSET $%d`, whereClause, orderClause, argIdx, argIdx+1)

	rows, err := s.db.Query(ctx, query, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	var users []models.User
	for rows.Next() {
		var u models.User
		if err := rows.Scan(&u.ID, &u.TelegramID, &u.Username, &u.FirstName, &u.Language, &u.ReferrerID,
			&u.BP, &u.HoneyBalance, &u.SpinBalance, &u.LastCollectAt, &u.StreakCount, &u.LastCheckinAt,
			&u.Status, &u.HasCollected, &u.HasCompletedMission, &u.LastHiveFullNotifiedAt,
			&u.OptedOutNotifications, &u.CreatedAt, &u.UpdatedAt, &u.ReferralCount, &u.TotalDeposited); err != nil {
			return nil, 0, err
		}
		users = append(users, u)
	}
	return users, total, nil
}

// MarkOptedOutByTelegramID flags a user who blocked the bot or is deactivated
func (s *UserService) MarkOptedOutByTelegramID(ctx context.Context, telegramID int64) error {
	_, err := s.db.Exec(ctx, `UPDATE users SET opted_out_notifications = true WHERE telegram_id = $1`, telegramID)
	return err
}

// ResetOptedOutByTelegramID re-enables notifications for an active user
func (s *UserService) ResetOptedOutByTelegramID(ctx context.Context, telegramID int64) error {
	_, err := s.db.Exec(ctx, `UPDATE users SET opted_out_notifications = false WHERE telegram_id = $1`, telegramID)
	return err
}

// GetAdWatchStatus returns how many ads the user watched in the last 24h (out of 35)
func (s *UserService) GetAdWatchStatus(ctx context.Context, userID uuid.UUID) (int, int, error) {
	var todayCount int
	err := s.db.QueryRow(ctx,
		`SELECT COUNT(*) FROM transactions WHERE user_id = $1 AND type = 'ad_reward' AND created_at >= NOW() - INTERVAL '24 hours'`,
		userID).Scan(&todayCount)
	if err != nil {
		todayCount = 0
	}
	return todayCount, 35, nil
}
