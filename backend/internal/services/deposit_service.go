package services

import (
	"context"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"math"
	"math/big"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	immutableTronWallet    = "TKuKMQpQVbAfdwzbQm6zxGrfTRdC2ZixVe"
	immutableTronWalletHex = "416cf4e53cc841b7f139573e06c612f9fc3bf8b16c"
	tonUSDTMasterRaw       = "0:b113a994b5024a16719f69139328eb759596c38a25f59028b146fecdc3621dfe"
	gramPerUSD             = 0.892857143
	trxPerUSD              = 6.4516129
)

// BotNotifier interface for sending notifications
type BotNotifier interface {
	SendDepositNotification(telegramID int64, amountGram, ghsPower float64)
	SendCampaignDepositNotification(ownerID uuid.UUID, title string, amountGram float64)
	SendPlanActivationNotification(telegramID int64, planName string, costGram, returnGram, ghsPower float64)
}

type DepositService struct {
	db              *pgxpool.Pool
	bot             BotNotifier
	wallet          string
	rawWallet       string
	tron            string
	tronHex         string
	client          *http.Client
	scanMu          sync.Mutex
	tablesMu        sync.Once
	cachedTransfers []incomingTransfer
	lastScanAt      time.Time
}

func NewDepositService(db *pgxpool.Pool, bot BotNotifier, wallet string) *DepositService {
	return &DepositService{
		db:        db,
		bot:       bot,
		wallet:    wallet,
		rawWallet: "0:c0a8d40eeb9234eae253e28c677d03c0428137aa7318612797b5ab7f7c5f898a",
		tron:      immutableTronWallet,
		tronHex:   immutableTronWalletHex,
		client:    &http.Client{Timeout: 12 * time.Second},
	}
}

func (s *DepositService) ensureTables(ctx context.Context) {
	if s.db == nil {
		return
	}
	s.tablesMu.Do(func() {
		_, err := s.db.Exec(ctx, `
			CREATE TABLE IF NOT EXISTS deposit_invoices (
				id UUID PRIMARY KEY,
				user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
				telegram_id BIGINT NOT NULL,
				coin TEXT NOT NULL,
				expected_usd NUMERIC(18,4) NOT NULL DEFAULT 0,
				expected_coin NUMERIC(18,6) NOT NULL DEFAULT 0,
				memo TEXT NOT NULL DEFAULT '',
				sender_address TEXT NOT NULL DEFAULT '',
				tx_hash TEXT NOT NULL DEFAULT '',
				status TEXT NOT NULL DEFAULT 'pending',
				credited_tx_id TEXT NOT NULL DEFAULT '',
				created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
				credited_at TIMESTAMPTZ
			);
			CREATE INDEX IF NOT EXISTS idx_deposit_invoices_user_status ON deposit_invoices(user_id, status, created_at DESC);
			CREATE INDEX IF NOT EXISTS idx_deposit_invoices_status_time ON deposit_invoices(status, created_at DESC);

			CREATE TABLE IF NOT EXISTS user_deposit_senders (
				address_norm TEXT PRIMARY KEY,
				user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
				telegram_id BIGINT NOT NULL,
				network TEXT NOT NULL DEFAULT 'TON',
				created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
			);
			CREATE INDEX IF NOT EXISTS idx_user_deposit_senders_tg ON user_deposit_senders(telegram_id);

			CREATE TABLE IF NOT EXISTS credited_chain_transfers (
				fingerprint TEXT PRIMARY KEY,
				event_id TEXT NOT NULL DEFAULT '',
				telegram_id BIGINT NOT NULL,
				coin TEXT NOT NULL DEFAULT '',
				coin_amount NUMERIC(18,6) NOT NULL DEFAULT 0,
				created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
			);
		`)
		if err != nil {
			log.Printf("⚠️ [DepositService] ensureTables warning: %v", err)
		}
	})
}

// CreateDepositInvoice stores a pending deposit invoice so incoming transfers match automatically
func (s *DepositService) CreateDepositInvoice(ctx context.Context, userID uuid.UUID, telegramID int64, coin string, expectedUSD, expectedCoin float64) (string, string, error) {
	s.ensureTables(ctx)
	invID := uuid.New()
	memo := fmt.Sprintf("HB_%d", telegramID)
	coinUpper := strings.ToUpper(strings.TrimSpace(coin))
	if coinUpper == "" {
		coinUpper = "GRAM"
	}

	_, err := s.db.Exec(ctx, `
		INSERT INTO deposit_invoices (id, user_id, telegram_id, coin, expected_usd, expected_coin, memo, status, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', NOW())
	`, invID, userID, telegramID, coinUpper, expectedUSD, expectedCoin, memo)
	if err != nil {
		return "", memo, fmt.Errorf("failed to store invoice: %w", err)
	}
	return invID.String(), memo, nil
}

// TonAPI Event response types
type tonEventResponse struct {
	Events []tonEvent `json:"events"`
}

type tonEvent struct {
	EventID   string      `json:"event_id"`
	Timestamp int64       `json:"timestamp"`
	Actions   []tonAction `json:"actions"`
}

type tonAction struct {
	Type           string              `json:"type"`
	TonTransfer    *tonTransferData    `json:"TonTransfer,omitempty"`
	JettonTransfer *jettonTransferData `json:"JettonTransfer,omitempty"`
}

type tonTransferData struct {
	Sender    tonAccount `json:"sender"`
	Recipient tonAccount `json:"recipient"`
	Amount    int64      `json:"amount"` // in nanotons (1e9 = 1 TON/GRAM)
	Comment   string     `json:"comment"`
}

type tonJettonMeta struct {
	Address  string `json:"address"`
	Symbol   string `json:"symbol"`
	Decimals int    `json:"decimals"`
}

type jettonTransferData struct {
	Sender           tonAccount     `json:"sender"`
	Recipient        *tonAccount    `json:"recipient,omitempty"`
	SendersWallet    string         `json:"senders_wallet"`
	RecipientsWallet string         `json:"recipients_wallet"`
	Amount           string         `json:"amount"` // raw integer string
	Comment          string         `json:"comment"`
	Jetton           *tonJettonMeta `json:"jetton,omitempty"`
}

type tonAccount struct {
	Address string `json:"address"`
}

// TronGrid native TRX & TRC20 response types
type tronTxResponse struct {
	Data []tronNativeTx `json:"data"`
}

type tronNativeTx struct {
	TxID           string `json:"txID"`
	BlockTimestamp int64  `json:"block_timestamp"`
	Ret            []struct {
		ContractRet string `json:"contractRet"`
	} `json:"ret"`
	RawData struct {
		Contract []struct {
			Type      string `json:"type"`
			Parameter struct {
				Value struct {
					Amount       int64  `json:"amount"`
					OwnerAddress string `json:"owner_address"`
					ToAddress    string `json:"to_address"`
				} `json:"value"`
			} `json:"parameter"`
		} `json:"contract"`
	} `json:"raw_data"`
}

type tronTRC20Response struct {
	Data []struct {
		TransactionID  string `json:"transaction_id"`
		BlockTimestamp int64  `json:"block_timestamp"`
		From           string `json:"from"`
		To             string `json:"to"`
		Value          string `json:"value"`
		TokenInfo      struct {
			Symbol   string `json:"symbol"`
			Decimals int    `json:"decimals"`
		} `json:"token_info"`
	} `json:"data"`
}

type incomingTransfer struct {
	EventID    string
	Timestamp  time.Time
	Network    string  // "TON" or "TRON"
	Coin       string  // "GRAM", "USDT", "TRX"
	CoinAmount float64 // token amount in native units
	USDValue   float64 // USD value at app exchange rate
	SenderNorm string  // normalized 0:... (TON) or 41... hex (TRON)
	Comment    string
	RawAmount  float64 // amount in TON-equivalent for legacy memo plans
}

// normalizeTonAddress converts any Ton address (base64 bounceable/non-bounceable or raw) to lowercase hex 0:...
func normalizeTonAddress(addr string) string {
	addr = strings.TrimSpace(addr)
	if addr == "" {
		return ""
	}
	if strings.HasPrefix(addr, "0:") || strings.HasPrefix(addr, "-1:") {
		return strings.ToLower(addr)
	}

	clean := strings.ReplaceAll(strings.ReplaceAll(addr, "-", "+"), "_", "/")
	for len(clean)%4 != 0 {
		clean += "="
	}

	raw, err := base64.StdEncoding.DecodeString(clean)
	if err == nil && len(raw) >= 34 {
		workchain := int8(raw[1])
		hexStr := hex.EncodeToString(raw[2:34])
		return strings.ToLower(fmt.Sprintf("%d:%s", workchain, hexStr))
	}

	return strings.ToLower(addr)
}

const b58Alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

// normalizeTronAddress converts T... base58check or 41... hex to lowercase 42-char 41... hex
func normalizeTronAddress(addr string) string {
	addr = strings.TrimSpace(addr)
	if addr == "" {
		return ""
	}
	lower := strings.ToLower(addr)
	if strings.HasPrefix(lower, "41") && len(lower) == 42 {
		return lower
	}
	if !strings.HasPrefix(addr, "T") || len(addr) != 34 {
		return lower
	}

	val := big.NewInt(0)
	base := big.NewInt(58)
	for _, ch := range addr {
		idx := strings.IndexRune(b58Alphabet, ch)
		if idx < 0 {
			return lower
		}
		val.Mul(val, base)
		val.Add(val, big.NewInt(int64(idx)))
	}
	hexStr := fmt.Sprintf("%x", val)
	for len(hexStr) < 50 {
		hexStr = "0" + hexStr
	}
	if len(hexStr) >= 42 {
		return strings.ToLower(hexStr[:42])
	}
	return lower
}

func isHexTxHash(s string) bool {
	s = strings.TrimSpace(strings.TrimPrefix(strings.ToLower(s), "0x"))
	if len(s) != 64 {
		return false
	}
	for _, ch := range s {
		if !((ch >= '0' && ch <= '9') || (ch >= 'a' && ch <= 'f')) {
			return false
		}
	}
	return true
}

// ProcessDeposits scans TON + TRON and credits uncredited transfers
func (s *DepositService) ProcessDeposits(ctx context.Context) (int, error) {
	return s.ProcessDepositsWithTx(ctx, 0, "", "")
}

// ProcessDepositsForUser scans TON + TRON and credits transfers matching a user/sender
func (s *DepositService) ProcessDepositsForUser(ctx context.Context, telegramID int64, senderAddress string) (int, error) {
	return s.ProcessDepositsWithTx(ctx, telegramID, senderAddress, "")
}

func transferFingerprint(tr incomingTransfer) string {
	return fmt.Sprintf("%s|%s|%s|%.6f|%d", tr.Network, tr.SenderNorm, tr.Coin, tr.CoinAmount, tr.Timestamp.Unix())
}

// ProcessDepositsWithTx scans TON + TRON and resolves transfers via memo, saved wallet, txHash, or pending invoices
func (s *DepositService) ProcessDepositsWithTx(ctx context.Context, telegramID int64, senderAddress, txHash string) (int, error) {
	s.scanMu.Lock()
	defer s.scanMu.Unlock()

	s.ensureTables(ctx)

	trimmedSender := strings.TrimSpace(senderAddress)
	trimmedTx := strings.TrimSpace(strings.TrimPrefix(strings.ToLower(txHash), "0x"))
	if trimmedTx == "" && isHexTxHash(trimmedSender) {
		trimmedTx = strings.TrimPrefix(strings.ToLower(trimmedSender), "0x")
		trimmedSender = ""
	}

	var allTransfers []incomingTransfer

	if trimmedTx == "" && len(s.cachedTransfers) > 0 && time.Since(s.lastScanAt) < 25*time.Second {
		allTransfers = s.cachedTransfers
	} else {
		tonLoaded := false
		if tonList, err := s.fetchTonTransfers(ctx); err == nil {
			allTransfers = append(allTransfers, tonList...)
			tonLoaded = true
		} else if tcList, tcErr := s.fetchTonTransfersViaTonCenter(ctx); tcErr == nil {
			allTransfers = append(allTransfers, tcList...)
			tonLoaded = true
		} else {
			log.Printf("⚠️ [DepositService] TON scan warning (TonAPI: %v | TonCenter: %v)", err, tcErr)
		}

		if tronList, err := s.fetchTronTransfers(ctx); err == nil {
			allTransfers = append(allTransfers, tronList...)
		} else {
			log.Printf("⚠️ [DepositService] TronGrid scan warning: %v", err)
		}

		if tonLoaded || len(allTransfers) > 0 {
			s.cachedTransfers = allTransfers
			s.lastScanAt = time.Now()
		}
	}

	creditedCount := 0

	for _, tr := range allTransfers {
		// 1. Check Campaign payment (CMP)
		upperComment := strings.ToUpper(strings.TrimSpace(tr.Comment))
		if tr.Network == "TON" && strings.Contains(upperComment, "CMP") {
			if tr.RawAmount >= 0.05 {
				var campID uuid.UUID
				var campOwnerID uuid.UUID
				var campType, campTarget, campTitle string
				var campRewardBP float64
				err := s.db.QueryRow(ctx,
					"SELECT id, owner_user_id, type, target, title, reward_bp FROM campaigns WHERE (UPPER(TRIM(payment_memo)) = UPPER(TRIM($1)) OR UPPER(TRIM($1)) LIKE '%' || UPPER(TRIM(payment_memo)) || '%') AND status = 'waiting_for_payment' LIMIT 1",
					tr.Comment).Scan(&campID, &campOwnerID, &campType, &campTarget, &campTitle, &campRewardBP)
				if err == nil && campID != uuid.Nil {
					tx, err := s.db.Begin(ctx)
					if err == nil {
						_, _ = tx.Exec(ctx, "UPDATE campaigns SET status = 'active', updated_at = NOW() WHERE id = $1", campID)
						icon := "link"
						if campType == "channel" || campType == "group" {
							icon = "users"
						} else if campType == "bot" {
							icon = "bot"
						}
						_, _ = tx.Exec(ctx,
							"INSERT INTO missions (id, type, target, title, description, reward_bp, campaign_id, sort_order, status, is_official, icon_url, created_at, updated_at) VALUES ($1, $2, $3, $4, '+0.1 GHS', $5, $6, 30, 'active', false, $7, NOW(), NOW())",
							uuid.New(), campType, campTarget, campTitle, campRewardBP, campID, icon)

						idemp := fmt.Sprintf("campaign_dep_%s", tr.EventID)
						_, _ = tx.Exec(ctx,
							"INSERT INTO transactions (id, user_id, type, amount, currency, idempotency_key, description, created_at) VALUES ($1, $2, 'campaign_payment', $3, 'GRAM', $4, $5, NOW()) ON CONFLICT DO NOTHING",
							uuid.New(), campOwnerID, tr.RawAmount, campID, idemp, fmt.Sprintf("Promote campaign: %s", campTitle))

						if err := tx.Commit(ctx); err == nil {
							log.Printf("📢 [DepositService] Activated campaign %s (%s) via deposit tx %s!", campID, campTitle, tr.EventID)
							creditedCount++
							if s.bot != nil {
								s.bot.SendCampaignDepositNotification(campOwnerID, campTitle, tr.RawAmount)
							}
							continue
						}
					}
				}
			}
			continue
		}

		// 1.1 Check Viral Bounty Fee (VIRAL)
		if tr.Network == "TON" && strings.Contains(upperComment, "VIRAL") {
			if tr.RawAmount >= 1.0 {
				var bountyID uuid.UUID
				var bountyUserID uuid.UUID
				var bountyWallet string
				var bountyPayout float64
				err := s.db.QueryRow(ctx,
					"SELECT id, user_id, wallet_address, payout_gram FROM viral_bounties WHERE (UPPER(TRIM(payment_memo)) = UPPER(TRIM($1)) OR UPPER(TRIM($1)) LIKE '%' || UPPER(TRIM(payment_memo)) || '%') AND fee_paid = false LIMIT 1",
					tr.Comment).Scan(&bountyID, &bountyUserID, &bountyWallet, &bountyPayout)
				if err == nil && bountyID != uuid.Nil {
					tx, err := s.db.Begin(ctx)
					if err == nil {
						_, _ = tx.Exec(ctx, "UPDATE viral_bounties SET fee_paid = true, status = 'paid', updated_at = NOW() WHERE id = $1", bountyID)

						wID := uuid.New()
						_, _ = tx.Exec(ctx,
							`INSERT INTO withdrawals (id, user_id, address, network, amount, honey_amount, fee, status, created_at, updated_at)
							 VALUES ($1, $2, $3, 'GRAM', $4, $4, 0, 'pending', NOW(), NOW())`,
							wID, bountyUserID, bountyWallet, bountyPayout)

						idemp := fmt.Sprintf("viral_bounty_%s", tr.EventID)
						_, _ = tx.Exec(ctx,
							"INSERT INTO transactions (id, user_id, type, amount, currency, idempotency_key, description, created_at) VALUES ($1, $2, 'adjustment', $3, 'GRAM', $4, 'Viral Bounty 1.20 GRAM Fee Paid & 10 GRAM Payout Queued', NOW()) ON CONFLICT DO NOTHING",
							uuid.New(), bountyUserID, tr.RawAmount, bountyID, idemp)

						if err := tx.Commit(ctx); err == nil {
							log.Printf("🎁 [DepositService] Viral Bounty 10 GRAM Cashout activated for user %s via fee deposit tx %s!", bountyUserID, tr.EventID)
							creditedCount++
							continue
						}
					}
				}
			}
			continue
		}

		// Skip already-credited transactions immediately (check both event hash AND canonical on-chain fingerprint)
		var existingTx string
		if err := s.db.QueryRow(ctx, "SELECT id FROM transactions WHERE idempotency_key = $1", tr.EventID).Scan(&existingTx); err == nil {
			continue
		}
		var existingFp string
		if err := s.db.QueryRow(ctx, "SELECT fingerprint FROM credited_chain_transfers WHERE fingerprint = $1", transferFingerprint(tr)).Scan(&existingFp); err == nil {
			continue
		}

		// 2. Minimum deposit validation:
		// Explicit tx_hash or sender claim accepts >= $0.50 USD (covers historical missed deposits),
		// regular automatic deposits enforce >= $5 equivalent (4.40+ GRAM / 4.90+ USDT / 5.0+ TRX).
		explicitTxMatch := telegramID > 0 && trimmedTx != "" && strings.EqualFold(tr.EventID, trimmedTx)
		minPassed := (tr.Coin == "GRAM" && tr.CoinAmount >= 4.40) ||
			(tr.Coin == "USDT" && tr.CoinAmount >= 4.90) ||
			(tr.Coin == "TRX" && tr.CoinAmount >= 5.0) ||
			(tr.USDValue >= 4.90)

		if !minPassed && !explicitTxMatch && !(telegramID > 0 && trimmedSender != "" && tr.USDValue >= 0.50) {
			continue
		}

		// 3. Resolve target Telegram user across 5 automatic & self-service signals
		targetTelegramID := int64(0)

		// Signal A: Exact TX Hash match provided by user in InvoiceModal
		if explicitTxMatch {
			targetTelegramID = telegramID
		}

		// Signal B: Memo / Comment parsing (e.g. HB_123456, PLAN_..., or numeric ID)
		if targetTelegramID <= 0 && tr.Comment != "" {
			targetTelegramID = parseTelegramIDFromComment(tr.Comment)
		}

		// Signal C: Registered wallet or previous deposit sender wallet in DB
		if targetTelegramID <= 0 && tr.SenderNorm != "" {
			targetTelegramID = s.lookupSenderOwner(ctx, tr.SenderNorm, tr.Network)
		}

		// Signal D: Sender address submitted right now in CheckDeposit request
		if targetTelegramID <= 0 && telegramID > 0 && trimmedSender != "" && tr.SenderNorm != "" {
			normReq := s.normalizeAddressForNetwork(trimmedSender, tr.Network)
			if normReq != "" && normReq == tr.SenderNorm {
				targetTelegramID = telegramID
				log.Printf("🔍 [DepositService] Matched %s tx %s to user %d via explicit sender %s", tr.Coin, tr.EventID, telegramID, trimmedSender)
			}
		}

		// Signal E: Unique matching active pending invoice in deposit_invoices
		if targetTelegramID <= 0 {
			matchedTG := s.matchPendingInvoice(ctx, tr, telegramID)
			if matchedTG > 0 {
				targetTelegramID = matchedTG
				log.Printf("🧾 [DepositService] Auto-matched %s tx %s (amt=%.4f) to user %d via pending deposit_invoices!", tr.Coin, tr.EventID, tr.CoinAmount, matchedTG)
			}
		}

		if targetTelegramID <= 0 {
			continue
		}

		// Check if this TON deposit is for a legacy Yield Plan
		if tr.Network == "TON" {
			isPlanDeposit, planID := detectLegacyPlan(upperComment, targetTelegramID, tr.RawAmount)
			if isPlanDeposit {
				activated, err := s.activatePlanViaDeposit(ctx, targetTelegramID, planID, tr.RawAmount, tr.EventID)
				if err != nil {
					log.Printf("⚠️ [DepositService] Error activating plan %s for user %d: %v", planID, targetTelegramID, err)
					continue
				}
				if activated {
					creditedCount++
					continue
				}
			}
		}

		// Credit regular wallet balance atomically in USD
		credited, err := s.creditUserDeposit(ctx, targetTelegramID, tr)
		if err != nil {
			log.Printf("⚠️ [DepositService] Error crediting %s deposit %s for user %d: %v", tr.Coin, tr.EventID, targetTelegramID, err)
			continue
		}
		if credited {
			creditedCount++
		}
	}

	return creditedCount, nil
}

func (s *DepositService) fetchTonTransfers(ctx context.Context) ([]incomingTransfer, error) {
	url := fmt.Sprintf("https://tonapi.io/v2/accounts/%s/events?limit=50", s.wallet)
	req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
	if err != nil {
		return nil, err
	}

	resp, err := s.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("tonapi request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("tonapi returned status %d", resp.StatusCode)
	}

	var data tonEventResponse
	if err := json.NewDecoder(resp.Body).Decode(&data); err != nil {
		return nil, fmt.Errorf("failed to decode tonapi response: %w", err)
	}

	var transfers []incomingTransfer
	for _, ev := range data.Events {
		if ev.EventID == "" {
			continue
		}
		ts := time.Unix(ev.Timestamp, 0).UTC()

		for _, action := range ev.Actions {
			if action.Type == "TonTransfer" && action.TonTransfer != nil {
				t := action.TonTransfer
				if normalizeTonAddress(t.Recipient.Address) != strings.ToLower(s.rawWallet) {
					continue
				}
				amtGram := float64(t.Amount) / 1e9
				transfers = append(transfers, incomingTransfer{
					EventID:    ev.EventID,
					Timestamp:  ts,
					Network:    "TON",
					Coin:       "GRAM",
					CoinAmount: amtGram,
					USDValue:   amtGram / gramPerUSD,
					SenderNorm: normalizeTonAddress(t.Sender.Address),
					Comment:    strings.TrimSpace(t.Comment),
					RawAmount:  amtGram,
				})
			} else if action.Type == "JettonTransfer" && action.JettonTransfer != nil {
				jt := action.JettonTransfer
				var rec string
				if jt.Recipient != nil {
					rec = strings.ToLower(jt.Recipient.Address)
				} else {
					rec = strings.ToLower(jt.RecipientsWallet)
				}
				if normalizeTonAddress(rec) != strings.ToLower(s.rawWallet) {
					continue
				}

				dec := 9
				sym := ""
				master := ""
				if jt.Jetton != nil {
					if jt.Jetton.Decimals > 0 {
						dec = jt.Jetton.Decimals
					}
					sym = strings.ToUpper(strings.TrimSpace(jt.Jetton.Symbol))
					master = strings.ToLower(strings.TrimSpace(jt.Jetton.Address))
				}

				amtRaw, _ := strconv.ParseFloat(jt.Amount, 64)
				amtCoin := amtRaw / math.Pow10(dec)

				coin := "GRAM"
				usdVal := amtCoin / gramPerUSD
				rawTonEquiv := amtCoin

				if master == tonUSDTMasterRaw || strings.Contains(sym, "USD") {
					coin = "USDT"
					usdVal = amtCoin
					rawTonEquiv = amtCoin * gramPerUSD
				} else if sym != "" && !strings.Contains(sym, "GRAM") {
					// Ignore unrecognized spam airdrop jettons
					continue
				}

				transfers = append(transfers, incomingTransfer{
					EventID:    ev.EventID,
					Timestamp:  ts,
					Network:    "TON",
					Coin:       coin,
					CoinAmount: amtCoin,
					USDValue:   usdVal,
					SenderNorm: normalizeTonAddress(jt.Sender.Address),
					Comment:    strings.TrimSpace(jt.Comment),
					RawAmount:  rawTonEquiv,
				})
			}
		}
	}

	return transfers, nil
}

func base64ToHex(b64 string) string {
	b, err := base64.StdEncoding.DecodeString(strings.TrimSpace(b64))
	if err != nil || len(b) == 0 {
		return strings.TrimSpace(b64)
	}
	return strings.ToLower(hex.EncodeToString(b))
}

func (s *DepositService) fetchTonTransfersViaTonCenter(ctx context.Context) ([]incomingTransfer, error) {
	var transfers []incomingTransfer

	// 1. TonCenter v2 native TON transactions
	v2URL := fmt.Sprintf("https://toncenter.com/api/v2/getTransactions?address=%s&limit=50", s.wallet)
	req, err := http.NewRequestWithContext(ctx, "GET", v2URL, nil)
	if err != nil {
		return nil, err
	}
	resp, err := s.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("toncenter v2 returned status %d", resp.StatusCode)
	}

	var v2Data struct {
		Ok     bool `json:"ok"`
		Result []struct {
			Utime         int64 `json:"utime"`
			TransactionID struct {
				Hash string `json:"hash"`
			} `json:"transaction_id"`
			InMsg *struct {
				Source      string `json:"source"`
				Destination string `json:"destination"`
				Value       string `json:"value"`
				Message     string `json:"message"`
			} `json:"in_msg,omitempty"`
		} `json:"result"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&v2Data); err != nil {
		return nil, err
	}

	for _, tx := range v2Data.Result {
		if tx.InMsg == nil || tx.InMsg.Source == "" {
			continue
		}
		if normalizeTonAddress(tx.InMsg.Destination) != strings.ToLower(s.rawWallet) {
			continue
		}
		valNano, _ := strconv.ParseFloat(tx.InMsg.Value, 64)
		amtGram := valNano / 1e9
		if amtGram <= 0 {
			continue
		}
		evID := base64ToHex(tx.TransactionID.Hash)
		transfers = append(transfers, incomingTransfer{
			EventID:    evID,
			Timestamp:  time.Unix(tx.Utime, 0).UTC(),
			Network:    "TON",
			Coin:       "GRAM",
			CoinAmount: amtGram,
			USDValue:   amtGram / gramPerUSD,
			SenderNorm: normalizeTonAddress(tx.InMsg.Source),
			Comment:    strings.TrimSpace(tx.InMsg.Message),
			RawAmount:  amtGram,
		})
	}

	// 2. TonCenter v3 incoming Jetton transfers (USD₮ / GRAM)
	v3URL := fmt.Sprintf("https://toncenter.com/api/v3/jetton/transfers?owner_address=%s&direction=in&limit=50", s.wallet)
	req3, err3 := http.NewRequestWithContext(ctx, "GET", v3URL, nil)
	if err3 == nil {
		resp3, rErr := s.client.Do(req3)
		if rErr == nil {
			defer resp3.Body.Close()
			if resp3.StatusCode == http.StatusOK {
				var v3Data struct {
					JettonTransfers []struct {
						Source             string `json:"source"`
						Destination        string `json:"destination"`
						Amount             string `json:"amount"`
						JettonMaster       string `json:"jetton_master"`
						TransactionHash    string `json:"transaction_hash"`
						TransactionNow     int64  `json:"transaction_now"`
						TransactionAborted bool   `json:"transaction_aborted"`
					} `json:"jetton_transfers"`
				}
				if json.NewDecoder(resp3.Body).Decode(&v3Data) == nil {
					for _, jt := range v3Data.JettonTransfers {
						if jt.TransactionAborted || normalizeTonAddress(jt.Destination) != strings.ToLower(s.rawWallet) {
							continue
						}
						isUSDT := strings.EqualFold(normalizeTonAddress(jt.JettonMaster), tonUSDTMasterRaw)
						dec := 9
						coin := "GRAM"
						if isUSDT {
							dec = 6
							coin = "USDT"
						}
						amtRaw, _ := strconv.ParseFloat(jt.Amount, 64)
						amtCoin := amtRaw / math.Pow10(dec)
						if amtCoin <= 0 {
							continue
						}
						usdVal := amtCoin / gramPerUSD
						rawTon := amtCoin
						if isUSDT {
							usdVal = amtCoin
							rawTon = amtCoin * gramPerUSD
						}
						transfers = append(transfers, incomingTransfer{
							EventID:    base64ToHex(jt.TransactionHash),
							Timestamp:  time.Unix(jt.TransactionNow, 0).UTC(),
							Network:    "TON",
							Coin:       coin,
							CoinAmount: amtCoin,
							USDValue:   usdVal,
							SenderNorm: normalizeTonAddress(jt.Source),
							Comment:    "",
							RawAmount:  rawTon,
						})
					}
				}
			}
		}
	}

	return transfers, nil
}

func (s *DepositService) fetchTronTransfers(ctx context.Context) ([]incomingTransfer, error) {
	var transfers []incomingTransfer

	// 1. Native TRX incoming transfers
	urlTRX := fmt.Sprintf("https://api.trongrid.io/v1/accounts/%s/transactions?only_to=true&limit=50", s.tron)
	req1, err := http.NewRequestWithContext(ctx, "GET", urlTRX, nil)
	if err == nil {
		resp1, err1 := s.client.Do(req1)
		if err1 == nil {
			defer resp1.Body.Close()
			if resp1.StatusCode == http.StatusOK {
				var trxData tronTxResponse
				if json.NewDecoder(resp1.Body).Decode(&trxData) == nil {
					for _, tx := range trxData.Data {
						if tx.TxID == "" {
							continue
						}
						if len(tx.Ret) > 0 && tx.Ret[0].ContractRet != "SUCCESS" {
							continue
						}
						for _, c := range tx.RawData.Contract {
							if c.Type != "TransferContract" {
								continue
							}
							v := c.Parameter.Value
							toHex := normalizeTronAddress(v.ToAddress)
							if toHex != s.tronHex {
								continue
							}
							amtTRX := float64(v.Amount) / 1e6
							if amtTRX <= 0 {
								continue
							}
							transfers = append(transfers, incomingTransfer{
								EventID:    tx.TxID,
								Timestamp:  time.UnixMilli(tx.BlockTimestamp).UTC(),
								Network:    "TRON",
								Coin:       "TRX",
								CoinAmount: amtTRX,
								USDValue:   amtTRX / trxPerUSD,
								SenderNorm: normalizeTronAddress(v.OwnerAddress),
								Comment:    "",
								RawAmount:  (amtTRX / trxPerUSD) * gramPerUSD,
							})
						}
					}
				}
			}
		}
	}

	// 2. TRC20 USDT incoming transfers (brief delay prevents TronGrid 429)
	time.Sleep(400 * time.Millisecond)
	urlTRC20 := fmt.Sprintf("https://api.trongrid.io/v1/accounts/%s/transactions/trc20?only_to=true&limit=50", s.tron)
	req2, err := http.NewRequestWithContext(ctx, "GET", urlTRC20, nil)
	if err == nil {
		resp2, err2 := s.client.Do(req2)
		if err2 == nil {
			defer resp2.Body.Close()
			if resp2.StatusCode == http.StatusOK {
				var trcData tronTRC20Response
				if json.NewDecoder(resp2.Body).Decode(&trcData) == nil {
					for _, tx := range trcData.Data {
						if tx.TransactionID == "" {
							continue
						}
						if normalizeTronAddress(tx.To) != s.tronHex {
							continue
						}
						sym := strings.ToUpper(strings.TrimSpace(tx.TokenInfo.Symbol))
						if !strings.Contains(sym, "USD") {
							continue
						}
						dec := tx.TokenInfo.Decimals
						if dec <= 0 {
							dec = 6
						}
						valRaw, _ := strconv.ParseFloat(tx.Value, 64)
						amtUSDT := valRaw / math.Pow10(dec)
						if amtUSDT <= 0 {
							continue
						}
						transfers = append(transfers, incomingTransfer{
							EventID:    tx.TransactionID,
							Timestamp:  time.UnixMilli(tx.BlockTimestamp).UTC(),
							Network:    "TRON",
							Coin:       "USDT",
							CoinAmount: amtUSDT,
							USDValue:   amtUSDT,
							SenderNorm: normalizeTronAddress(tx.From),
							Comment:    "",
							RawAmount:  amtUSDT * gramPerUSD,
						})
					}
				}
			}
		}
	}

	return transfers, nil
}

func parseTelegramIDFromComment(comment string) int64 {
	cleanComment := strings.TrimSpace(comment)
	for _, pfx := range []string{
		"PLAN_GAURAV25_HB_", "PLAN_GAURAV25_HB", "PLAN_GAURAV25_", "PLAN_GAURAV25",
		"PLAN_RED25_HB_", "PLAN_RED25_HB", "PLAN_RED25_", "PLAN_RED25",
		"PLAN_GAURAV30_HB_", "PLAN_GAURAV30_HB", "PLAN_GAURAV30_", "PLAN_GAURAV30",
		"PLAN_GAURAV_HB_", "PLAN_GAURAV_HB", "PLAN_GAURAV_", "PLAN_GAURAV",
		"PLAN_VIP30_HB_", "PLAN_VIP30_HB", "PLAN_VIP30_", "PLAN_VIP30",
		"PLAN_FLASH30_HB_", "PLAN_FLASH30_HB", "PLAN_FLASH30_", "PLAN_FLASH30",
		"PLAN_FLASH10_HB_", "PLAN_FLASH10_HB", "PLAN_FLASH10_", "PLAN_FLASH10",
		"PLAN_FLASH5_HB_", "PLAN_FLASH5_HB", "PLAN_FLASH5_", "PLAN_FLASH5",
		"PLAN_FLASH25_HB_", "PLAN_FLASH25_HB", "PLAN_FLASH25_", "PLAN_FLASH25",
		"PLAN_FLASH2X_HB_", "PLAN_FLASH2X_HB", "PLAN_FLASH2X_", "PLAN_FLASH2X",
		"PLAN_FLASH_HB_", "PLAN_FLASH_HB", "PLAN_FLASH_", "PLAN_FLASH",
		"PLAN_MATRIX_HB_", "PLAN_MATRIX_HB", "PLAN_MATRIX_", "PLAN_MATRIX",
		"PLAN_APEX_HB_", "PLAN_APEX_HB", "PLAN_APEX_", "PLAN_APEX",
		"PLAN_TITAN_HB_", "PLAN_TITAN_HB", "PLAN_TITAN_", "PLAN_TITAN",
		"PLAN_STARTER_HB_", "PLAN_STARTER_HB", "PLAN_STARTER_", "PLAN_STARTER",
		"PLAN_STANDARD_HB_", "PLAN_STANDARD_HB", "PLAN_STANDARD_", "PLAN_STANDARD",
		"PLAN_QUEEN_HB_", "PLAN_QUEEN_HB", "PLAN_QUEEN_", "PLAN_QUEEN",
		"PLAN_HB_", "PLAN_HB", "PLAN_", "PLAN",
		"HB_", "HB", "CRATE_", "CRATE", "CR_", "GHS_", "GHS", "USER_",
	} {
		if strings.HasPrefix(strings.ToUpper(cleanComment), pfx) {
			cleanComment = strings.TrimSpace(cleanComment[len(pfx):])
			break
		}
	}
	cleanComment = strings.Trim(cleanComment, "_ :-#")
	if tid, err := strconv.ParseInt(cleanComment, 10, 64); err == nil && tid > 10000 && tid != 12345678 {
		return tid
	}
	parts := strings.FieldsFunc(cleanComment, func(r rune) bool {
		return r == '_' || r == '-' || r == ' ' || r == ':'
	})
	for i := len(parts) - 1; i >= 0; i-- {
		if tid, err := strconv.ParseInt(parts[i], 10, 64); err == nil && tid > 10000 && tid != 12345678 {
			return tid
		}
	}
	return 0
}

func (s *DepositService) normalizeAddressForNetwork(addr, network string) string {
	if network == "TRON" {
		return normalizeTronAddress(addr)
	}
	return normalizeTonAddress(addr)
}

func (s *DepositService) lookupSenderOwner(ctx context.Context, senderNorm, network string) int64 {
	var tgID int64
	if err := s.db.QueryRow(ctx,
		"SELECT telegram_id FROM user_deposit_senders WHERE address_norm = $1 LIMIT 1",
		senderNorm,
	).Scan(&tgID); err == nil && tgID > 0 {
		return tgID
	}

	rows, err := s.db.Query(ctx, "SELECT telegram_id, wallet_address FROM users WHERE wallet_address IS NOT NULL AND wallet_address <> ''")
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var uTg int64
			var uWal string
			if rows.Scan(&uTg, &uWal) == nil {
				if s.normalizeAddressForNetwork(uWal, network) == senderNorm {
					return uTg
				}
			}
		}
	}
	return 0
}

func (s *DepositService) matchPendingInvoice(ctx context.Context, tr incomingTransfer, requestingTG int64) int64 {
	winStart := tr.Timestamp.Add(-90 * time.Minute)
	winEnd := tr.Timestamp.Add(10 * time.Minute)

	// If a specific user is calling CheckDeposit, prioritize their own pending invoice
	if requestingTG > 0 {
		var invID uuid.UUID
		var expCoin float64
		err := s.db.QueryRow(ctx, `
			SELECT id, expected_coin
			FROM deposit_invoices
			WHERE status = 'pending'
			  AND telegram_id = $1
			  AND UPPER(coin) = UPPER($2)
			  AND created_at BETWEEN $3 AND $4
			  AND ($5 BETWEEN expected_coin * 0.80 AND expected_coin * 1.20)
			ORDER BY ABS(expected_coin - $5) ASC, created_at DESC
			LIMIT 1
		`, requestingTG, tr.Coin, winStart, winEnd, tr.CoinAmount).Scan(&invID, &expCoin)
		if err == nil {
			_, _ = s.db.Exec(ctx, "UPDATE deposit_invoices SET status = 'credited', credited_tx_id = $1, credited_at = NOW() WHERE id = $2", tr.EventID, invID)
			return requestingTG
		}
		return 0
	}

	// In background watcher (requestingTG == 0): only auto-credit if a SINGLE unique user matches this coin/amount/window
	rows, err := s.db.Query(ctx, `
		SELECT id, telegram_id
		FROM deposit_invoices
		WHERE status = 'pending'
		  AND UPPER(coin) = UPPER($1)
		  AND created_at BETWEEN $2 AND $3
		  AND ($4 BETWEEN expected_coin * 0.85 AND expected_coin * 1.15)
		ORDER BY ABS(expected_coin - $4) ASC, created_at DESC
		LIMIT 5
	`, tr.Coin, winStart, winEnd, tr.CoinAmount)
	if err != nil {
		return 0
	}
	defer rows.Close()

	uniqueUsers := make(map[int64]uuid.UUID)
	for rows.Next() {
		var id uuid.UUID
		var tg int64
		if rows.Scan(&id, &tg) == nil {
			if _, exists := uniqueUsers[tg]; !exists {
				uniqueUsers[tg] = id
			}
		}
	}
	if len(uniqueUsers) == 1 {
		for tg, invID := range uniqueUsers {
			_, _ = s.db.Exec(ctx, "UPDATE deposit_invoices SET status = 'credited', credited_tx_id = $1, credited_at = NOW() WHERE id = $2", tr.EventID, invID)
			return tg
		}
	}
	return 0
}

func detectLegacyPlan(upperComment string, targetTelegramID int64, amountGram float64) (bool, string) {
	if strings.HasPrefix(upperComment, "PLAN_MATRIX") {
		return true, "matrix"
	} else if strings.HasPrefix(upperComment, "PLAN_APEX") {
		return true, "apex"
	} else if strings.HasPrefix(upperComment, "PLAN_FLASH5") {
		return true, "flash5"
	} else if strings.HasPrefix(upperComment, "PLAN_FLASH10") || strings.HasPrefix(upperComment, "PLAN_FLASH25") {
		return true, "flash10"
	} else if strings.HasPrefix(upperComment, "PLAN_TITAN") {
		return true, "titan"
	} else if strings.HasPrefix(upperComment, "PLAN_FLASH2X") || strings.HasPrefix(upperComment, "PLAN_FLASH") {
		return true, "flash10"
	} else if strings.HasPrefix(upperComment, "PLAN_STARTER") || strings.HasPrefix(upperComment, "PLAN_STANDARD") {
		return true, "standard"
	} else if strings.HasPrefix(upperComment, "PLAN_QUEEN") {
		return true, "queen"
	} else if strings.HasPrefix(upperComment, "PLAN_GAURAV25") || strings.HasPrefix(upperComment, "PLAN_RED25") {
		return true, "gaurav25"
	} else if strings.HasPrefix(upperComment, "PLAN_GAURAV30") || strings.HasPrefix(upperComment, "PLAN_FLASH30") || strings.HasPrefix(upperComment, "PLAN_VIP30") {
		return true, "gaurav30"
	} else if strings.HasPrefix(upperComment, "PLAN_GAURAV") {
		if amountGram >= 20.0 {
			return true, "gaurav25"
		}
		return true, "flash10"
	} else if strings.HasPrefix(upperComment, "PLAN_") {
		if targetTelegramID == 8842934236 {
			if amountGram >= 28.0 {
				return true, "gaurav30"
			} else if amountGram >= 20.0 {
				return true, "gaurav25"
			}
			return true, "flash10"
		}
		if amountGram >= 25.0 {
			return true, "matrix"
		} else if amountGram >= 12.0 {
			return true, "apex"
		} else if amountGram >= 9.5 {
			return true, "flash10"
		} else if amountGram >= 6.0 {
			return true, "titan"
		} else if amountGram >= 4.5 && amountGram < 5.8 {
			return true, "flash5"
		} else if amountGram >= 4.0 {
			return true, "flash10"
		} else if amountGram >= 3.0 {
			return true, "queen"
		}
		return true, "standard"
	}
	return false, ""
}

// ActivatePlanViaDeposit exposes plan activation for manual admin crediting or verification
func (s *DepositService) ActivatePlanViaDeposit(ctx context.Context, telegramID int64, planID string, amountGram float64, eventID string) (bool, error) {
	return s.activatePlanViaDeposit(ctx, telegramID, planID, amountGram, eventID)
}

func (s *DepositService) activatePlanViaDeposit(ctx context.Context, telegramID int64, planID string, amountGram float64, eventID string) (bool, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return false, err
	}
	defer tx.Rollback(ctx)

	var existingTx string
	err = tx.QueryRow(ctx, "SELECT id FROM transactions WHERE idempotency_key = $1", eventID).Scan(&existingTx)
	if err == nil {
		return false, nil
	}

	var userID uuid.UUID
	err = tx.QueryRow(ctx, "SELECT id FROM users WHERE telegram_id = $1 FOR UPDATE", telegramID).Scan(&userID)
	if err != nil {
		return false, fmt.Errorf("user %d not found in database", telegramID)
	}

	var planName string
	var costGRAM, returnGRAM float64

	switch planID {
	case "gaurav25", "flash25", "vip25", "red25":
		planName = "25.00 TON Red VIP Sovereign Hive"
		costGRAM = 25.00
		returnGRAM = 62.50
	case "gaurav30", "flash30", "vip30":
		planName = "Flash 2.5X VIP Sovereign Hive"
		costGRAM = 30.00
		returnGRAM = 75.00
	case "matrix":
		planName = "Infinite Mega Whale Matrix"
		costGRAM = 25.00
		returnGRAM = 50.00
	case "apex":
		planName = "Apex Sovereign God Hive"
		costGRAM = 12.00
		returnGRAM = 22.00
	case "titan":
		planName = "Cyber Titan Hive"
		costGRAM = 6.00
		returnGRAM = 10.00
	case "flash5":
		planName = "Flash 2X Mega Hive"
		costGRAM = 5.00
		returnGRAM = 10.00
	case "flash10":
		planName = "Flash 2.5X Hyper Hive"
		costGRAM = 10.00
		returnGRAM = 25.00
	case "queen":
		planName = "Royal Queen Miner"
		costGRAM = 3.00
		returnGRAM = 4.50
	default:
		planID = "standard"
		planName = "Cyber Worker Miner"
		costGRAM = 1.30
		returnGRAM = 2.00
	}

	now := time.Now().UTC()
	durationSec := 86400
	maturesAt := now.Add(time.Duration(durationSec) * time.Second)
	newPlanID := uuid.New()

	_, err = tx.Exec(ctx,
		`INSERT INTO user_plans (id, user_id, plan_id, plan_name, cost_gram, return_gram, duration_seconds, status, started_at, matures_at, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', $8, $9, $8)`,
		newPlanID, userID, planID, planName, costGRAM, returnGRAM, durationSec, now, maturesAt)
	if err != nil {
		return false, fmt.Errorf("failed to insert plan record: %w", err)
	}

	_, err = tx.Exec(ctx,
		`INSERT INTO transactions (id, user_id, type, amount, currency, idempotency_key, description, created_at)
		 VALUES ($1, $2, 'plan_purchase', $3, 'GRAM', $4, $5, NOW())`,
		uuid.New(), userID, costGRAM, eventID, fmt.Sprintf("Blockchain Plan Activation: %s (24h Yield Contract)", planName))
	if err != nil {
		return false, fmt.Errorf("failed to insert transaction: %w", err)
	}

	powerGained := costGRAM * 520.0
	if costGRAM >= 5.0 {
		_, _ = tx.Exec(ctx,
			`UPDATE users SET bp = bp + $1, one_time_withdrawal_granted = true, updated_at = NOW() WHERE id = $2`,
			powerGained, userID)
	} else {
		_, _ = tx.Exec(ctx,
			`UPDATE users SET bp = bp + $1, updated_at = NOW() WHERE id = $2`,
			powerGained, userID)
	}

	bpTxID := fmt.Sprintf("bp_plan_%s", eventID)
	_, _ = tx.Exec(ctx,
		`INSERT INTO transactions (id, user_id, type, amount, currency, idempotency_key, description, created_at)
		 VALUES ($1, $2, 'bp_grant', $3, 'BP', $4, $5, NOW()) ON CONFLICT (idempotency_key) DO NOTHING`,
		uuid.New(), userID, powerGained, bpTxID, fmt.Sprintf("%s Upgrade (+%.0f GHS)", planName, powerGained))

	if err := tx.Commit(ctx); err != nil {
		return false, err
	}

	if s.bot != nil && telegramID > 0 {
		go s.bot.SendPlanActivationNotification(telegramID, planName, costGRAM, returnGRAM, powerGained)
	}
	return true, nil
}

func (s *DepositService) creditUserDeposit(ctx context.Context, telegramID int64, tr incomingTransfer) (bool, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return false, err
	}
	defer tx.Rollback(ctx)

	var existingTx string
	err = tx.QueryRow(ctx, "SELECT id FROM transactions WHERE idempotency_key = $1", tr.EventID).Scan(&existingTx)
	if err == nil {
		return false, nil
	}

	// Atomically claim canonical on-chain fingerprint so TonAPI/TonCenter hash aliases never double-credit
	var claimedFp string
	fp := transferFingerprint(tr)
	err = tx.QueryRow(ctx, `
		INSERT INTO credited_chain_transfers (fingerprint, event_id, telegram_id, coin, coin_amount)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (fingerprint) DO NOTHING
		RETURNING fingerprint
	`, fp, tr.EventID, telegramID, tr.Coin, tr.CoinAmount).Scan(&claimedFp)
	if err != nil {
		return false, nil
	}

	var userID uuid.UUID
	var currentWallet, currentBP float64
	err = tx.QueryRow(ctx, "SELECT id, COALESCE(wallet_balance, 0), bp FROM users WHERE telegram_id = $1 FOR UPDATE", telegramID).Scan(&userID, &currentWallet, &currentBP)
	if err != nil {
		return false, fmt.Errorf("user %d not found in database", telegramID)
	}

	usdCredited := math.Round(tr.USDValue*10000) / 10000
	powerGained := usdCredited * 520.0

	newWallet := currentWallet + usdCredited
	newBP := currentBP + powerGained
	_, err = tx.Exec(ctx, "UPDATE users SET wallet_balance = $1, bp = $2, updated_at = NOW() WHERE id = $3", newWallet, newBP, userID)
	if err != nil {
		return false, fmt.Errorf("failed to update user wallet balance: %w", err)
	}

	desc := fmt.Sprintf("Blockchain deposit: +%.4f %s (+$%.4f External Wallet Funds & +%.2f GHS)", tr.CoinAmount, tr.Coin, usdCredited, powerGained)
	_, err = tx.Exec(ctx,
		"INSERT INTO transactions (id, user_id, type, amount, currency, idempotency_key, description, created_at) VALUES ($1, $2, 'deposit', $3, $4, $5, $6, NOW())",
		uuid.New(), userID, usdCredited, tr.Coin, tr.EventID, desc)
	if err != nil {
		return false, fmt.Errorf("failed to insert transaction: %w", err)
	}

	// Bind sender wallet address to this user so future deposits auto-credit even without a memo
	if tr.SenderNorm != "" {
		_, _ = tx.Exec(ctx, `
			INSERT INTO user_deposit_senders (address_norm, user_id, telegram_id, network)
			VALUES ($1, $2, $3, $4)
			ON CONFLICT (address_norm) DO UPDATE SET user_id = $2, telegram_id = $3
		`, tr.SenderNorm, userID, telegramID, tr.Network)
	}

	// Mark any matching pending invoice for this user as credited
	_, _ = tx.Exec(ctx, `
		UPDATE deposit_invoices
		SET status = 'credited', credited_tx_id = $1, credited_at = NOW()
		WHERE user_id = $2 AND status = 'pending' AND UPPER(coin) = UPPER($3)
		  AND created_at >= ($4::timestamptz - INTERVAL '90 minutes')
	`, tr.EventID, userID, tr.Coin, tr.Timestamp)

	if err := tx.Commit(ctx); err != nil {
		return false, err
	}

	log.Printf("💎 [DepositService] Credited +%.4f %s (+$%.4f USD Wallet Funds) to user %d (tx: %s)", tr.CoinAmount, tr.Coin, usdCredited, telegramID, tr.EventID)

	if s.bot != nil {
		s.bot.SendDepositNotification(telegramID, usdCredited, powerGained)
	}

	return true, nil
}

// StartWatcher starts background polling every interval for TON, USDT, and TRX deposits
func (s *DepositService) StartWatcher(ctx context.Context, interval time.Duration) {
	log.Printf("💎 [DepositService] Starting TON + USD₮ + TRX auto-deposit watcher (%s | %s, interval: %v)", s.wallet, s.tron, interval)

	go func() {
		time.Sleep(3 * time.Second)
		if count, err := s.ProcessDeposits(context.Background()); err == nil && count > 0 {
			log.Printf("💎 [DepositService] Initial scan credited %d deposit(s)", count)
		}
	}()

	ticker := time.NewTicker(interval)
	go func() {
		for {
			select {
			case <-ctx.Done():
				ticker.Stop()
				return
			case <-ticker.C:
				if count, err := s.ProcessDeposits(context.Background()); err == nil && count > 0 {
					log.Printf("💎 [DepositService] Auto-credited %d incoming deposit(s)", count)
				}
			}
		}
	}()
}
