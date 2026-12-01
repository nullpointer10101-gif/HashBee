package models

import (
	"time"

	"github.com/google/uuid"
)

// User statuses
const (
	UserStatusActive  = "active"
	UserStatusBanned  = "banned"
	UserStatusFlagged = "flagged"
)

type User struct {
	ID                    uuid.UUID  `json:"id" db:"id"`
	TelegramID            int64      `json:"telegram_id" db:"telegram_id"`
	Username              string     `json:"username" db:"username"`
	FirstName             string     `json:"first_name" db:"first_name"`
	Language              string     `json:"language" db:"language"`
	ReferrerID            *uuid.UUID `json:"referrer_id,omitempty" db:"referrer_id"`
	ReferralCount         int        `json:"referral_count"`
	TotalDeposited        float64    `json:"total_deposited"`
	BP                    float64    `json:"bp" db:"bp"`
	HoneyBalance          float64    `json:"honey_balance" db:"honey_balance"`
	LastCollectAt         time.Time  `json:"last_collect_at" db:"last_collect_at"`
	StreakCount           int        `json:"streak_count" db:"streak_count"`
	LastCheckinAt         *time.Time `json:"last_checkin_at,omitempty" db:"last_checkin_at"`
	Status                string     `json:"status" db:"status"`
	HasCollected          bool       `json:"has_collected" db:"has_collected"`
	HasCompletedMission   bool       `json:"has_completed_mission" db:"has_completed_mission"`
	LastHiveFullNotifiedAt *time.Time `json:"last_hive_full_notified_at,omitempty" db:"last_hive_full_notified_at"`
	OptedOutNotifications bool       `json:"opted_out_notifications" db:"opted_out_notifications"`
	HasOpenedApp          bool       `json:"has_opened_app" db:"has_opened_app"`
	SpinBalance           int        `json:"spin_balance" db:"spin_balance"`
	OneTimeWithdrawalGranted bool       `json:"one_time_withdrawal_granted" db:"one_time_withdrawal_granted"`
	CreatedAt             time.Time  `json:"created_at" db:"created_at"`
	UpdatedAt             time.Time  `json:"updated_at" db:"updated_at"`
}

// HiveStatus represents the current pending honey and earning state
type HiveStatus struct {
	PendingHoney    float64   `json:"pending_honey"`
	EarningRate     float64   `json:"earning_rate_per_second"` // Honey/sec
	CapReachedAt    *time.Time `json:"cap_reached_at,omitempty"`
	IsFull          bool      `json:"is_full"`
	CapHours        float64   `json:"cap_hours"`
	SecondsSinceCollect float64 `json:"seconds_since_collect"`
}

// UserProfile is the public user view for the mini app
type UserProfile struct {
	ID                       uuid.UUID  `json:"id"`
	TelegramID               int64      `json:"telegram_id"`
	Username                 string     `json:"username"`
	FirstName                string     `json:"first_name"`
	BP                       float64    `json:"bp"`
	HoneyBalance             float64    `json:"honey_balance"`
	WalletBalance            float64    `json:"wallet_balance"`
	Has5GramMiner            bool       `json:"has_5gram_miner"`
	SpinBalance              int        `json:"spin_balance"`
	Hive                     HiveStatus `json:"hive"`
	StreakCount              int        `json:"streak_count"`
	Status                   string     `json:"status"`
	LastCollectAt            time.Time  `json:"last_collect_at"`
	CreatedAt                time.Time  `json:"created_at"`
	ReferralCount            int        `json:"referral_count"`
	PlansActiveCount         int        `json:"plans_active_count"`
	PlansCompletedCount      int        `json:"plans_completed_count"`
	CratesOpenedCount        int        `json:"crates_opened_count"`
	FriendCratesOpenedCount  int        `json:"friend_crates_opened_count"`
	CanWithdrawLifetime      bool       `json:"can_withdraw_lifetime"`
	OneTimeWithdrawalGranted bool       `json:"one_time_withdrawal_granted"`
	WalletAddress            string     `json:"wallet_address"`
	WalletNetwork            string     `json:"wallet_network"`
}

// Referral statuses
const (
	ReferralStatusPending = "pending"
	ReferralStatusActive  = "active"
)

type Referral struct {
	ID             uuid.UUID  `json:"id" db:"id"`
	ReferrerID     uuid.UUID  `json:"referrer_id" db:"referrer_id"`
	ReferredID     uuid.UUID  `json:"referred_id" db:"referred_id"`
	Level          int        `json:"level" db:"level"`
	Status         string     `json:"status" db:"status"`
	RewardPaid     bool       `json:"reward_paid" db:"reward_paid"`
	SpinRewardPaid bool       `json:"spin_reward_paid" db:"spin_reward_paid"`
	CreatedAt      time.Time  `json:"created_at" db:"created_at"`
	ActivatedAt    *time.Time `json:"activated_at,omitempty" db:"activated_at"`

	// Joined fields for API responses
	ReferredUsername  string `json:"referred_username,omitempty"`
	ReferredFirstName string `json:"referred_first_name,omitempty"`
}

// Mission types
const (
	MissionTypeChannel   = "channel"
	MissionTypeGroup     = "group"
	MissionTypeBot       = "bot"
	MissionTypeLink      = "link"
	MissionTypeMilestone = "milestone"
	MissionTypeCheckin   = "checkin"
)

// Mission statuses
const (
	MissionStatusActive  = "active"
	MissionStatusPaused  = "paused"
	MissionStatusDeleted = "deleted"
)

type Mission struct {
	ID             uuid.UUID  `json:"id" db:"id"`
	Type           string     `json:"type" db:"type"`
	Target         *string    `json:"target,omitempty" db:"target"`
	Title          string     `json:"title" db:"title"`
	Description    *string    `json:"description,omitempty" db:"description"`
	RewardBP       float64    `json:"reward_bp" db:"reward_bp"`
	CampaignID     *uuid.UUID `json:"campaign_id,omitempty" db:"campaign_id"`
	MilestoneCount *int       `json:"milestone_count,omitempty" db:"milestone_count"`
	SortOrder      int        `json:"sort_order" db:"sort_order"`
	Status         string     `json:"status" db:"status"`
	IsOfficial     bool       `json:"is_official" db:"is_official"`
	IconURL        *string    `json:"icon_url,omitempty" db:"icon_url"`
	CreatedAt      time.Time  `json:"created_at" db:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at" db:"updated_at"`

	// Joined completion status (for user-specific responses)
	UserStatus *string `json:"user_status,omitempty"` // pending, verified, done
	Progress   *int    `json:"progress,omitempty"`    // for milestone missions
}

// MissionCompletion statuses
const (
	CompletionStatusPending    = "pending"
	CompletionStatusVerified   = "verified"
	CompletionStatusFailed     = "failed"
	CompletionStatusRewardPaid = "reward_paid"
)

type MissionCompletion struct {
	ID            uuid.UUID  `json:"id" db:"id"`
	UserID        uuid.UUID  `json:"user_id" db:"user_id"`
	MissionID     uuid.UUID  `json:"mission_id" db:"mission_id"`
	Status        string     `json:"status" db:"status"`
	ClickToken    *string    `json:"click_token,omitempty" db:"click_token"`
	VerifiedAt    *time.Time `json:"verified_at,omitempty" db:"verified_at"`
	RewardPaidAt  *time.Time `json:"reward_paid_at,omitempty" db:"reward_paid_at"`
	CreatedAt     time.Time  `json:"created_at" db:"created_at"`
}

// Campaign statuses
const (
	CampaignStatusPending   = "pending"
	CampaignStatusActive    = "active"
	CampaignStatusPaused    = "paused"
	CampaignStatusCompleted = "completed"
	CampaignStatusCancelled = "cancelled"
	CampaignStatusRejected  = "rejected"
)

// Campaign types
const (
	CampaignTypeLink    = "link"
	CampaignTypeChannel = "channel"
	CampaignTypeGroup   = "group"
	CampaignTypeBot     = "bot"
)

type Campaign struct {
	ID               uuid.UUID `json:"id" db:"id"`
	OwnerUserID      uuid.UUID `json:"owner_user_id" db:"owner_user_id"`
	Type             string    `json:"type" db:"type"`
	Target           string    `json:"target" db:"target"`
	Title            string    `json:"title" db:"title"`
	TotalCompletions int       `json:"total_completions" db:"total_completions"`
	DoneCompletions  int       `json:"done_completions" db:"done_completions"`
	RewardBP         float64   `json:"reward_bp" db:"reward_bp"`
	Cost             float64   `json:"cost" db:"cost"`
	Status           string    `json:"status" db:"status"`
	VerificationType string    `json:"verification_type" db:"verification_type"` // api, timer
	AdminNotes       *string   `json:"admin_notes,omitempty" db:"admin_notes"`
	PaymentMemo      *string   `json:"payment_memo,omitempty" db:"payment_memo"`
	CreatedAt        time.Time `json:"created_at" db:"created_at"`
	UpdatedAt        time.Time `json:"updated_at" db:"updated_at"`
}

// Transaction types
const (
	TxTypeCollect          = "collect"
	TxTypeReferralReward   = "referral_reward"
	TxTypeMissionReward    = "mission_reward"
	TxTypeCheckinReward    = "checkin_reward"
	TxTypeWithdrawal       = "withdrawal"
	TxTypeCampaignPayment  = "campaign_payment"
	TxTypeReinvest         = "reinvest"
	TxTypeBPPurchase       = "bp_purchase"
	TxTypeAdjustment       = "adjustment"
)

type Transaction struct {
	ID             uuid.UUID  `json:"id" db:"id"`
	UserID         uuid.UUID  `json:"user_id" db:"user_id"`
	Type           string     `json:"type" db:"type"`
	Amount         float64    `json:"amount" db:"amount"`
	Currency       string     `json:"currency" db:"currency"`
	RefID          *uuid.UUID `json:"ref_id,omitempty" db:"ref_id"`
	RefType        *string    `json:"ref_type,omitempty" db:"ref_type"`
	IdempotencyKey *string    `json:"idempotency_key,omitempty" db:"idempotency_key"`
	Description    *string    `json:"description,omitempty" db:"description"`
	CreatedAt      time.Time  `json:"created_at" db:"created_at"`
}

// Withdrawal statuses
const (
	WithdrawalStatusPending    = "pending"
	WithdrawalStatusProcessing = "processing"
	WithdrawalStatusPaid       = "paid"
	WithdrawalStatusRejected   = "rejected"
)

type Withdrawal struct {
	ID          uuid.UUID  `json:"id" db:"id"`
	UserID      uuid.UUID  `json:"user_id" db:"user_id"`
	Address     string     `json:"address" db:"address"`
	Network     string     `json:"network" db:"network"`
	Amount      float64    `json:"amount" db:"amount"`
	HoneyAmount float64    `json:"honey_amount" db:"honey_amount"`
	Fee         float64    `json:"fee" db:"fee"`
	Status      string     `json:"status" db:"status"`
	TxHash      *string    `json:"tx_hash,omitempty" db:"tx_hash"`
	Reason      *string    `json:"reason,omitempty" db:"reason"`
	ProcessedBy *uuid.UUID `json:"processed_by,omitempty" db:"processed_by"`
	CreatedAt   time.Time  `json:"created_at" db:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at" db:"updated_at"`
}

// AdminUser roles
const (
	AdminRoleSuperAdmin = "super_admin"
	AdminRoleSupport    = "support"
	AdminRoleFinance    = "finance"
)

type AdminUser struct {
	ID           uuid.UUID `json:"id" db:"id"`
	Email        string    `json:"email" db:"email"`
	PasswordHash string    `json:"-" db:"password_hash"`
	Role         string    `json:"role" db:"role"`
	Status       string    `json:"status" db:"status"`
	CreatedAt    time.Time `json:"created_at" db:"created_at"`
	UpdatedAt    time.Time `json:"updated_at" db:"updated_at"`
}

type AuditLog struct {
	ID         uuid.UUID  `json:"id" db:"id"`
	AdminID    *uuid.UUID `json:"admin_id,omitempty" db:"admin_id"`
	Action     string     `json:"action" db:"action"`
	TargetType *string    `json:"target_type,omitempty" db:"target_type"`
	TargetID   *uuid.UUID `json:"target_id,omitempty" db:"target_id"`
	BeforeData interface{} `json:"before_data,omitempty" db:"before_data"`
	AfterData  interface{} `json:"after_data,omitempty" db:"after_data"`
	IPAddress  *string    `json:"ip_address,omitempty" db:"ip_address"`
	CreatedAt  time.Time  `json:"created_at" db:"created_at"`
}

type FraudFlag struct {
	ID        uuid.UUID   `json:"id" db:"id"`
	UserID    uuid.UUID   `json:"user_id" db:"user_id"`
	Reason    string      `json:"reason" db:"reason"`
	Metadata  interface{} `json:"metadata,omitempty" db:"metadata"`
	Resolved  bool        `json:"resolved" db:"resolved"`
	CreatedAt time.Time   `json:"created_at" db:"created_at"`
}

type Setting struct {
	Key         string    `json:"key" db:"key"`
	Value       string    `json:"value" db:"value"`
	Description *string   `json:"description,omitempty" db:"description"`
	UpdatedAt   time.Time `json:"updated_at" db:"updated_at"`
}

// Plan status constants
const (
	PlanStatusActive  = "active"
	PlanStatusClaimed = "claimed"
)

// UserPlan represents an active or claimed 24h daily yield plan
type UserPlan struct {
	ID              uuid.UUID  `json:"id" db:"id"`
	UserID          uuid.UUID  `json:"user_id" db:"user_id"`
	PlanID          string     `json:"plan_id" db:"plan_id"` // starter, standard, queen
	PlanName        string     `json:"plan_name" db:"plan_name"`
	CostGRAM        float64    `json:"cost_gram" db:"cost_gram"`
	ReturnGRAM      float64    `json:"return_gram" db:"return_gram"`
	DurationSeconds int        `json:"duration_seconds" db:"duration_seconds"`
	Status          string     `json:"status" db:"status"` // active, claimed
	StartedAt       time.Time  `json:"started_at" db:"started_at"`
	MaturesAt       time.Time  `json:"matures_at" db:"matures_at"`
	ClaimedAt       *time.Time `json:"claimed_at,omitempty" db:"claimed_at"`
	CreatedAt       time.Time  `json:"created_at" db:"created_at"`

	// Calculated fields for API response
	SecondsRemaining int     `json:"seconds_remaining"`
	ProgressPercent  float64 `json:"progress_percent"`
	IsReadyToClaim   bool    `json:"is_ready_to_claim"`
	ProfitGRAM       float64 `json:"profit_gram"`
}

// PlanTier represents an available plan in the store
type PlanTier struct {
	ID              string  `json:"id"`
	Name            string  `json:"name"`
	Subtitle        string  `json:"subtitle"`
	Badge           string  `json:"badge"`
	CostGRAM        float64 `json:"cost_gram"`
	ReturnGRAM      float64 `json:"return_gram"`
	ProfitGRAM      float64 `json:"profit_gram"`
	ProfitPercent   float64 `json:"profit_percent"`
	DurationHours   int     `json:"duration_hours"`
	MaxPerAccount   int     `json:"max_per_account"` // 1 for starter, 0 for unlimited
	IsLimited       bool    `json:"is_limited"`
	UserPurchased   int     `json:"user_purchased"`
	CanPurchase     bool    `json:"can_purchase"`
	Icon            string  `json:"icon"`
	AccentColor     string  `json:"accent_color"`
}

// =====================================================
// Vaultfinity Models (Safecrackers, Energy & Heist)
// =====================================================

type UserCrew struct {
	ID            uuid.UUID `json:"id" db:"id"`
	UserID        uuid.UUID `json:"user_id" db:"user_id"`
	CrewType      string    `json:"crew_type" db:"crew_type"`
	Name          string    `json:"name" db:"name"`
	Count         int       `json:"count" db:"count"`
	DailyGoldRate float64   `json:"daily_gold_rate" db:"daily_gold_rate"`
	CostUSD       float64   `json:"cost_usd" db:"cost_usd"`
	CreatedAt     time.Time `json:"created_at" db:"created_at"`
	UpdatedAt     time.Time `json:"updated_at" db:"updated_at"`
}

type CrewCatalogItem struct {
	ID            string  `json:"id"`
	Name          string  `json:"name"`
	DailyGoldRate float64 `json:"daily_gold_rate"`
	DailyUSD      float64 `json:"daily_usd"`
	CostUSD       float64 `json:"cost_usd"`
	RoiDailyPct   string  `json:"roi_daily_pct"`
	OwnedCount    int     `json:"owned_count"`
	Badge         string  `json:"badge"`
	Icon          string  `json:"icon"`
}

type EnergyPack struct {
	ID            string  `json:"id"`
	Name          string  `json:"name"`
	EnergyKWh     float64 `json:"energy_kwh"`
	CostUSD       float64 `json:"cost_usd"`
	DurationLabel string  `json:"duration_label"`
	Badge         string  `json:"badge,omitempty"`
}

type VaultStatus struct {
	GoldStash           float64           `json:"gold_stash"`
	GoldUSD             float64           `json:"gold_usd"`
	WalletBalance       float64           `json:"wallet_balance"`
	Has5GramMiner       bool              `json:"has_5gram_miner"`
	GoldPerSecond       float64           `json:"gold_per_second"`
	DailyGoldTotal      float64           `json:"daily_gold_total"`
	DailyUSDTotal       float64           `json:"daily_usd_total"`
	EnergyKWh           float64           `json:"energy_kwh"`
	EnergyDurationHours float64           `json:"energy_duration_hours"`
	IsEnergyDepleted    bool              `json:"is_energy_depleted"`
	ActiveCrewCount     int               `json:"active_crew_count"`
	Crew                []UserCrew        `json:"crew"`
	CrewCatalog         []CrewCatalogItem `json:"crew_catalog"`
	EnergyPacks         []EnergyPack      `json:"energy_packs"`
	StreakDay           int               `json:"streak_day"`
	StreakClaimedToday  bool              `json:"streak_claimed_today"`
	NextClaimSeconds    int64             `json:"next_claim_seconds"`
	StreakRewards       []float64         `json:"streak_rewards"`
}

type SyndicateEarning struct {
	ID         uuid.UUID `json:"id" db:"id"`
	ReferrerID uuid.UUID `json:"referrer_id" db:"referrer_id"`
	BuyerID    uuid.UUID `json:"buyer_id" db:"buyer_id"`
	SourceType string    `json:"source_type" db:"source_type"`
	SourceItem string    `json:"source_item" db:"source_item"`
	AmountUSD  float64   `json:"amount_usd" db:"amount_usd"`
	CreatedAt  time.Time `json:"created_at" db:"created_at"`

	// Joined
	BuyerUsername string `json:"buyer_username,omitempty"`
}

type SyndicateResponse struct {
	InviteLink       string             `json:"invite_link"`
	FriendsCount     int                `json:"friends_count"`
	FriendsPurseUSD  float64            `json:"friends_purse_usd"`
	TotalEarnedUSD   float64            `json:"total_earned_usd"`
	RecentActivities []SyndicateEarning `json:"recent_activities"`
}


