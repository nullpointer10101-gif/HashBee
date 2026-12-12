package bot

import (
	"sync"
	"sync/atomic"
	"time"
	"context"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"strings"

	tgbotapi "github.com/go-telegram-bot-api/telegram-bot-api/v5"
	"github.com/google/uuid"
	"hashbee/internal/config"
	"hashbee/internal/services"
)

// WebApp structures for Telegram Bot API compatible with all tgbotapi versions
type WebAppInfo struct {
	URL string `json:"url"`
}

type InlineKeyboardButtonWithWebApp struct {
	Text              string      `json:"text"`
	URL               string      `json:"url,omitempty"`
	WebApp            *WebAppInfo `json:"web_app,omitempty"`
	IconCustomEmojiID string      `json:"icon_custom_emoji_id,omitempty"`
	Style             string      `json:"style,omitempty"`
}

type InlineKeyboardMarkupCustom struct {
	InlineKeyboard [][]InlineKeyboardButtonWithWebApp `json:"inline_keyboard"`
}

const PayoutsChannelURL = "https://t.me/HashBeePayouts"
const SupportTelegramURL = "https://t.me/bonkcs99"

func newStartTwoButtonKeyboard(appBtnText, appURL, payoutBtnText, payoutURL string) InlineKeyboardMarkupCustom {
	appBtnText = strings.TrimSpace(appBtnText)
	if appBtnText == "" {
		appBtnText = "Launch Heist Miner"
	}
	appURL = strings.TrimSpace(appURL)
	if appURL == "" {
		appURL = "https://miniapp-five-topaz.vercel.app"
	}
	payoutBtnText = strings.TrimSpace(payoutBtnText)
	if payoutBtnText == "" {
		payoutBtnText = "Official Payouts ↗️"
	}
	payoutURL = strings.TrimSpace(payoutURL)
	if payoutURL == "" {
		payoutURL = PayoutsChannelURL
	}

	appIcon, appStyle := inferButtonStyleAndIcon(appBtnText)
	appBtn := InlineKeyboardButtonWithWebApp{
		Text:              appBtnText,
		IconCustomEmojiID: appIcon,
		Style:             appStyle,
	}
	if strings.HasPrefix(appURL, "https://t.me/") || strings.HasPrefix(appURL, "http://t.me/") {
		appBtn.URL = appURL
	} else {
		appBtn.WebApp = &WebAppInfo{URL: appURL}
	}

	payoutBtn := InlineKeyboardButtonWithWebApp{
		Text:              payoutBtnText,
		URL:               payoutURL,
		IconCustomEmojiID: "5309929258443874898",
		Style:             "success",
	}

	supportBtn := InlineKeyboardButtonWithWebApp{
		Text:              "Support: @bonkcs99",
		URL:               SupportTelegramURL,
		IconCustomEmojiID: "5417915203100613993",
		Style:             "primary",
	}

	return InlineKeyboardMarkupCustom{
		InlineKeyboard: [][]InlineKeyboardButtonWithWebApp{
			{appBtn},
			{payoutBtn},
			{supportBtn},
		},
	}
}

func newWebAppKeyboard(text, url string) InlineKeyboardMarkupCustom {
	text = strings.TrimSpace(text)
	if text == "" {
		text = "Play Heist Miner"
	}
	url = strings.TrimSpace(url)
	if url == "" {
		url = "https://miniapp-five-topaz.vercel.app"
	}

	iconID, style := inferButtonStyleAndIcon(text)
	btn := InlineKeyboardButtonWithWebApp{
		Text:              text,
		IconCustomEmojiID: iconID,
		Style:             style,
	}

	if strings.HasPrefix(url, "https://t.me/") || strings.HasPrefix(url, "http://t.me/") {
		btn.URL = url
	} else {
		btn.WebApp = &WebAppInfo{URL: url}
	}

	return InlineKeyboardMarkupCustom{
		InlineKeyboard: [][]InlineKeyboardButtonWithWebApp{
			{btn},
		},
	}
}

func newWebAppWithTeslaPromoKeyboard(text, url string) InlineKeyboardMarkupCustom {
	return newStartTwoButtonKeyboard(text, url, "💸 Join Payouts Channel ↗️", PayoutsChannelURL)
}

type Bot struct {
	api      *tgbotapi.BotAPI
	cfg      *config.Config
	userSvc  *services.UserService
	settings *services.SettingsService
}

func (b *Bot) SetSettingsService(s *services.SettingsService) {
	b.settings = s
}

func cleanMarkdownName(name string) string {
	name = strings.TrimSpace(name)
	if name == "" {
		return "Operative"
	}
	replacer := strings.NewReplacer(
		"_", " ",
		"*", " ",
		"[", "(",
		"]", ")",
		"`", "'",
	)
	cleaned := replacer.Replace(name)
	runes := []rune(cleaned)
	if len(runes) > 30 {
		return string(runes[:30])
	}
	return cleaned
}

func New(cfg *config.Config, userSvc *services.UserService) (*Bot, error) {
	token := strings.Trim(strings.TrimSpace(cfg.BotToken), "\"' \r\n\t")
	if strings.Contains(token, "dgo1XgjU") {
		token = strings.ReplaceAll(token, "dgo1XgjU", "dgolXgjU")
	}
	if token == "" {
		token = "8883872480:AAFcNCc0Id1aC4Z81_yCEMVkXr_dgolXgjU"
	}
	cfg.BotToken = token

	api, err := tgbotapi.NewBotAPI(token)
	if err != nil {
		return nil, fmt.Errorf("failed to create bot: %w", err)
	}

	log.Printf("🔨 Heist Miner Bot authorized as @%s (%s)", api.Self.UserName, api.Self.FirstName)
	if api.Self.UserName != "" {
		cfg.BotUsername = api.Self.UserName
	} else {
		cfg.BotUsername = "hashbe_bot"
	}
	botInstance := &Bot{api: api, cfg: cfg, userSvc: userSvc}
	botInstance.ensureBotMetadata()
	return botInstance, nil
}

func (b *Bot) ensureBotMetadata() {
	if b == nil || b.cfg == nil || b.cfg.BotToken == "" {
		return
	}
	go func() {
		apiBase := fmt.Sprintf("https://api.telegram.org/bot%s", b.cfg.BotToken)

		// 1. setMyName
		http.Post(apiBase+"/setMyName", "application/json", strings.NewReader(`{"name":"Heist Miner 🔨"}`))

		// 2. setMyDescription
		desc := `{"description":"🔨 Welcome to Heist Miner — Cyber Heist Tycoon!\n\n🥷 Hire Safecrackers to drill bullion from the cyber vault 24/7\n🔋 Charge auxiliary batteries & maintain power streaks\n🔥 Smelt Gold directly into Real USD / TON / USDT / TRX\n👥 Build your Syndicate & earn 10% lifetime cuts on all hires & batteries\n\n👇 Tap \"🔨 Play Heist Miner\" below to start drilling!"}`
		http.Post(apiBase+"/setMyDescription", "application/json", strings.NewReader(desc))

		// 3. setMyShortDescription
		shortDesc := `{"short_description":"🔨 Crack the cyber vault & earn crypto 24/7! Smelt gold into real cashouts."}`
		http.Post(apiBase+"/setMyShortDescription", "application/json", strings.NewReader(shortDesc))

		// 4. setChatMenuButton
		appURL := b.cfg.MiniAppURL
		if appURL == "" {
			appURL = "https://miniapp-five-topaz.vercel.app"
		}
		menuPayload := fmt.Sprintf(`{"menu_button":{"type":"web_app","text":"🔨 Play Heist Miner","web_app":{"url":"%s"}}}`, appURL)
		http.Post(apiBase+"/setChatMenuButton", "application/json", strings.NewReader(menuPayload))

		// 5. setMyCommands
		cmdsPayload := `{"commands":[{"command":"start","description":"🔨 Launch Heist Miner Mini App"},{"command":"withdraw","description":"💸 Withdraw Cash & 5 GRAM Miner Check"},{"command":"balance","description":"💰 View Cashout & Wallet Balance"},{"command":"support","description":"💬 24/7 VIP Support (@bonkcs99)"},{"command":"help","description":"📖 Heist Guide & Withdrawal Rules"}]}`
		http.Post(apiBase+"/setMyCommands", "application/json", strings.NewReader(cmdsPayload))
	}()
}

func (b *Bot) GetSelf() *tgbotapi.User {
	if b == nil || b.api == nil {
		return nil
	}
	return &b.api.Self
}

// SetWebhook sets the bot webhook URL
func (b *Bot) SetWebhook(webhookURL string) error {
	trimmed := strings.TrimRight(strings.TrimSpace(webhookURL), "/")
	fullURL := strings.TrimSuffix(trimmed, "/bot/webhook") + "/bot/webhook"
	reqURL := fmt.Sprintf("https://api.telegram.org/bot%s/setWebhook", b.cfg.BotToken)
	var payload string
	if b.cfg.WebhookSecret != "" {
		payload = fmt.Sprintf(`{"url":"%s","secret_token":"%s"}`, fullURL, b.cfg.WebhookSecret)
	} else {
		payload = fmt.Sprintf(`{"url":"%s"}`, fullURL)
	}
	resp, err := http.Post(reqURL, "application/json", strings.NewReader(payload))
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	return nil
}

func (b *Bot) HandleUpdate(update tgbotapi.Update) {
	if update.Message == nil {
		return
	}

	msg := update.Message

	// Ensure any user messaging the bot is registered and marked reachable for broadcasts
	if msg.From != nil && msg.From.ID > 0 && b.userSvc != nil && !msg.IsCommand() {
		lowerText := strings.ToLower(strings.TrimSpace(msg.Text))
		go func(from tgbotapi.User) {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			_, _, _ = b.userSvc.GetOrCreate(ctx, from.ID, from.UserName, from.FirstName, from.LanguageCode, nil)
		}(*msg.From)
		if strings.Contains(lowerText, "withdraw") || strings.Contains(lowerText, "cashout") || strings.Contains(lowerText, "payout") {
			b.handleWithdraw(msg)
		}
		return
	}

	if !msg.IsCommand() {
		return
	}

	// Reset opt-out on any command (/start, /balance, /withdraw, /help, /support) so returning users always receive broadcasts
	if msg.From != nil && msg.From.ID > 0 && b.userSvc != nil && msg.Command() != "start" {
		go func(tid int64) {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			_ = b.userSvc.ResetOptedOutByTelegramID(ctx, tid)
		}(msg.From.ID)
	}

	switch msg.Command() {
	case "start":
		b.handleStart(msg)
	case "withdraw":
		b.handleWithdraw(msg)
	case "support":
		b.handleSupport(msg)
	case "help":
		b.handleHelp(msg)
	case "balance":
		b.handleBalance(msg)
	}
}

func (b *Bot) getFreshMiniAppURL() string {
	miniAppURL := b.cfg.MiniAppURL
	if miniAppURL == "" {
		miniAppURL = "https://miniapp-five-topaz.vercel.app"
	}
	versionQuery := fmt.Sprintf("v=%d", time.Now().Unix())
	if strings.Contains(miniAppURL, "?") {
		return miniAppURL + "&" + versionQuery
	}
	return miniAppURL + "?" + versionQuery
}

func (b *Bot) handleStart(msg *tgbotapi.Message) {
	args := strings.TrimSpace(msg.CommandArguments())
	var referrerTelegramID *int64
	if args != "" {
		if refID, err := strconv.ParseInt(args, 10, 64); err == nil && refID != msg.From.ID {
			referrerTelegramID = &refID
		}
	}

	// Run user creation asynchronously so Telegram /start responds instantly without DB latency
	if b.userSvc != nil {
		go func(from tgbotapi.User, refID *int64) {
			ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
			defer cancel()
			newUser, isNew, _ := b.userSvc.GetOrCreate(ctx, from.ID, from.UserName, from.FirstName, from.LanguageCode, refID)
			if isNew && refID != nil && newUser != nil {
				log.Printf("👤 Operative %d registered via referrer %d", from.ID, *refID)
			}
		}(*msg.From, referrerTelegramID)
	}

	b.SendWelcomeToNewUser(msg.Chat.ID, msg.From.FirstName, referrerTelegramID)
}

func parseRetryAfterSeconds(err error) int {
	if err == nil {
		return 0
	}
	errLower := strings.ToLower(err.Error())
	idx := strings.Index(errLower, "retry after ")
	if idx < 0 {
		if strings.Contains(errLower, "too many requests") {
			return 5
		}
		return 0
	}
	rest := errLower[idx+len("retry after "):]
	digits := ""
	for _, ch := range rest {
		if ch >= '0' && ch <= '9' {
			digits += string(ch)
		} else {
			break
		}
	}
	if sec, convErr := strconv.Atoi(digits); convErr == nil && sec > 0 {
		if sec > 60 {
			return 60
		}
		return sec
	}
	return 5
}

func isDeadChatError(err error) bool {
	if err == nil {
		return false
	}
	errMsg := strings.ToLower(err.Error())
	return strings.Contains(errMsg, "blocked by the user") ||
		strings.Contains(errMsg, "user is deactivated") ||
		strings.Contains(errMsg, "chat not found") ||
		strings.Contains(errMsg, "bot was kicked") ||
		strings.Contains(errMsg, "bot was blocked")
}

// sendPremiumMessage sends a message formatted with Telegram Premium animated <tg-emoji> tags
// and custom button icons/styles, respecting Telegram 429 flood retry-after windows and falling back cleanly.
func (b *Bot) sendPremiumMessage(chatID int64, rawText string, kb *InlineKeyboardMarkupCustom) error {
	if b == nil || b.api == nil || chatID == 0 {
		return fmt.Errorf("bot unavailable")
	}

	premiumHTML, fallbackHTML := FormatTelegramPremiumHTML(rawText)

	msg := tgbotapi.NewMessage(chatID, premiumHTML)
	msg.ParseMode = "HTML"
	msg.DisableWebPagePreview = true
	if kb != nil {
		msg.ReplyMarkup = *kb
	}

	var err error
	for attempt := 0; attempt < 3; attempt++ {
		_, err = b.api.Send(msg)
		if err == nil {
			return nil
		}
		if isDeadChatError(err) {
			return err
		}
		if retrySec := parseRetryAfterSeconds(err); retrySec > 0 {
			time.Sleep(time.Duration(retrySec+1) * time.Second)
			continue
		}
		break
	}

	// Fallback 1: HTML without custom <tg-emoji> tags and without custom button icon/style
	fbMsg := tgbotapi.NewMessage(chatID, fallbackHTML)
	fbMsg.ParseMode = "HTML"
	fbMsg.DisableWebPagePreview = true
	if kb != nil {
		fbMsg.ReplyMarkup = stripKeyboardPremium(*kb)
	}
	var err2 error
	for attempt := 0; attempt < 2; attempt++ {
		_, err2 = b.api.Send(fbMsg)
		if err2 == nil {
			return nil
		}
		if isDeadChatError(err2) {
			return err2
		}
		if retrySec := parseRetryAfterSeconds(err2); retrySec > 0 {
			time.Sleep(time.Duration(retrySec+1) * time.Second)
			continue
		}
		break
	}

	// Fallback 2: Plain text
	plainMsg := tgbotapi.NewMessage(chatID, rawText)
	plainMsg.DisableWebPagePreview = true
	if kb != nil {
		plainMsg.ReplyMarkup = stripKeyboardPremium(*kb)
	}
	_, err3 := b.api.Send(plainMsg)
	return err3
}

// SendWelcomeToNewUser delivers the starter gift and active announcement to any new or starting operative
func (b *Bot) SendWelcomeToNewUser(telegramID int64, firstName string, referrerTelegramID *int64) {
	if b == nil || b.api == nil || telegramID == 0 {
		return
	}

	miniAppURL := b.getFreshMiniAppURL()
	appURLWithRef := miniAppURL
	if referrerTelegramID != nil && *referrerTelegramID != 0 {
		appURLWithRef = fmt.Sprintf("%s&ref=%d", miniAppURL, *referrerTelegramID)
	}

	// Auto-set the chat menu button for this user to open the Mini App
	go func(chatID int64, appURL string) {
		reqURL := fmt.Sprintf("https://api.telegram.org/bot%s/setChatMenuButton", b.cfg.BotToken)
		payload := fmt.Sprintf(`{"chat_id":%d,"menu_button":{"type":"web_app","text":"🔨 Play Heist Miner","web_app":{"url":"%s"}}}`, chatID, appURL)
		_, _ = http.Post(reqURL, "application/json", strings.NewReader(payload))
	}(telegramID, appURLWithRef)

	keyboard := newStartTwoButtonKeyboard("Launch Heist Miner", appURLWithRef, "Official Payouts ↗️", PayoutsChannelURL)

	cleanName := cleanMarkdownName(firstName)
	welcomeText := fmt.Sprintf(`🚀 🎉 *HEIST MINER — DAILY CASH ENGINE* 💎
━━━━━━━━━━━━━━━━━━━━━
🥳 *Welcome, %s! Starter Gift Ready:*

🎁 *+$0.50* Free Starter Balance
💵 *Earn up to 50%% Daily Cash* on $20 / $30 / $50 Plans
⚡️ Instant Payouts in *TON, USD₮ & TRX*`, cleanName)

	if referrerTelegramID != nil && *referrerTelegramID != 0 {
		welcomeText += fmt.Sprintf("\n🤝 *Syndicate Boost:* Recruited by operative `%d`!", *referrerTelegramID)
	}

	welcomeText += "\n━━━━━━━━━━━━━━━━━━━━━\n👇 *Tap below to launch & earn daily cash:*"

	_ = b.sendPremiumMessage(telegramID, welcomeText, &keyboard)

	// Deliver active hype broadcast announcement to future joining operative
	if b.settings != nil {
		go func() {
			time.Sleep(1500 * time.Millisecond)
			ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
			defer cancel()

			activeMsg, _ := b.settings.Get(ctx, "active_broadcast_message")
			if activeMsg != "" {
				btnText, _ := b.settings.Get(ctx, "active_broadcast_button_text")
				if btnText == "" {
					btnText = "Start Earning Daily Cash ➔"
				}
				btnURL, _ := b.settings.Get(ctx, "active_broadcast_button_url")
				if btnURL == "" {
					btnURL = appURLWithRef
				}

				userMsg := strings.ReplaceAll(activeMsg, "{name}", cleanName)
				userMsg = strings.ReplaceAll(userMsg, "{first_name}", cleanName)

				kb := newWebAppKeyboard(btnText, btnURL)
				_ = b.sendPremiumMessage(telegramID, userMsg, &kb)
			}
		}()
	}
}

func (b *Bot) handleSupport(msg *tgbotapi.Message) {
	text := `💬 *HEIST MINER — 24/7 VIP SUPPORT* 💎
━━━━━━━━━━━━━━━━━━━━━
Need help with deposits, daily cash plans, or payouts?

👉 *Direct Support:* [@bonkcs99](https://t.me/bonkcs99) ⚡️
━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to chat 1-on-1:*`

	miniAppURL := b.getFreshMiniAppURL()
	keyboard := InlineKeyboardMarkupCustom{
		InlineKeyboard: [][]InlineKeyboardButtonWithWebApp{
			{
				{Text: "Chat with Support: @bonkcs99 ➔", URL: SupportTelegramURL, IconCustomEmojiID: "5417915203100613993", Style: "success"},
			},
			{
				{Text: "Launch Heist Miner", WebApp: &WebAppInfo{URL: miniAppURL}, IconCustomEmojiID: "5445284980978621387", Style: "primary"},
			},
		},
	}

	_ = b.sendPremiumMessage(msg.Chat.ID, text, &keyboard)
}

func (b *Bot) handleHelp(msg *tgbotapi.Message) {
	text := `🚀 *HEIST MINER — DAILY CASH GUIDE* 💎
━━━━━━━━━━━━━━━━━━━━━
🔥 *1. Buy Miners & Earn Daily Cash:*
• *Master Vault Boss ($5)* ➔ *$1.75/Day (35%% Daily Return)*
• *$20 Miner* ➔ *$8.00/Day (40%% Daily Return)*
• *$30 Miner* ➔ *$13.50/Day (45%% Daily Return)*
• *$50 Miner* ➔ *$25.00/Day (50%% Daily Return)*

💎 *2. Wallet Funds Rule:*
All Miners are purchased & held using *External Wallet Funds* (TON / USD₮ / TRX) only — in-game available balance cannot buy Miners.

⚡️ *3. Instant Withdrawals:*
Hold at least *1 Miner worth 5+ GRAM ($5.00+)* to withdraw anytime with zero fees! 💸

💬 *4. 24/7 VIP Support:*
Message [@bonkcs99](https://t.me/bonkcs99) anytime!
━━━━━━━━━━━━━━━━━━━━━
👇 *Launch app & start earning daily cash:*`

	miniAppURL := b.getFreshMiniAppURL()
	keyboard := newStartTwoButtonKeyboard("Launch Heist Miner", miniAppURL, "Official Payouts ↗️", PayoutsChannelURL)

	_ = b.sendPremiumMessage(msg.Chat.ID, text, &keyboard)
}

func (b *Bot) handleBalance(msg *tgbotapi.Message) {
	miniAppURL := b.getFreshMiniAppURL()
	keyboard := newStartTwoButtonKeyboard("Launch Heist Miner", miniAppURL, "Official Payouts ↗️", PayoutsChannelURL)

	user, err := b.userSvc.GetByTelegramID(context.Background(), msg.From.ID)
	if err != nil {
		_ = b.sendPremiumMessage(msg.Chat.ID, "🚀 *Welcome to Heist Miner!* Tap below to launch and claim your free *$0.50* starter gift! 🎁", &keyboard)
		return
	}

	profile := b.userSvc.GetUserProfile(context.Background(), user)
	minerStatus := "🔒 Requires 5+ GRAM Miner"
	if profile.CanWithdrawLifetime {
		minerStatus = "✅ Qualified (5+ GRAM Miner Active)"
	}

	text := fmt.Sprintf(`🚀 *YOUR HEIST MINER BALANCE* 💎
━━━━━━━━━━━━━━━━━━━━━
💰 In-Game Cashout Balance: *$%.4f USD*
💳 External Wallet Funds: *$%.4f USD*
⛏️ Withdrawal Status: *%s*
⚡️ Drill Hashrate: *%.1f GHS*
🔥 Login Streak: *%d days*

⚠️ _Miners are purchased only from External Wallet Funds._
👇 *Open app to buy a 5+ GRAM Miner or request cashout:*`, user.HoneyBalance, profile.WalletBalance, minerStatus, user.BP, user.StreakCount)

	_ = b.sendPremiumMessage(msg.Chat.ID, text, &keyboard)
}

func (b *Bot) handleWithdraw(msg *tgbotapi.Message) {
	if msg.From == nil {
		return
	}
	user, err := b.userSvc.GetByTelegramID(context.Background(), msg.From.ID)
	if err != nil {
		b.SendWithdrawalRequirementNotification(msg.Chat.ID)
		return
	}

	profile := b.userSvc.GetUserProfile(context.Background(), user)
	if !profile.CanWithdrawLifetime {
		b.SendWithdrawalRequirementNotification(msg.Chat.ID)
		return
	}

	miniAppURL := b.getFreshMiniAppURL()
	keyboard := newStartTwoButtonKeyboard("Withdraw Now ➔", miniAppURL, "Official Payouts ↗️", PayoutsChannelURL)
	text := fmt.Sprintf(`💸 *WITHDRAWALS UNLOCKED!* ✅
━━━━━━━━━━━━━━━━━━━━━
⛏️ *5+ GRAM Miner:* *Active & Verified* 🔥
💰 *In-Game Cashout Balance:* *$%.4f USD*
💳 *External Wallet Funds:* *$%.4f USD*

👇 *Open Wallet tab in Heist Miner to cash out to TON / USD₮ / TRX:*`, user.HoneyBalance, profile.WalletBalance)

	_ = b.sendPremiumMessage(msg.Chat.ID, text, &keyboard)
}

// SendWithdrawalRequirementNotification tells user they must buy & hold at least 1 5+ GRAM Miner via External Wallet Funds
func (b *Bot) SendWithdrawalRequirementNotification(telegramID int64) {
	if b == nil || b.api == nil || telegramID == 0 {
		return
	}
	miniAppURL := b.getFreshMiniAppURL()
	keyboard := InlineKeyboardMarkupCustom{
		InlineKeyboard: [][]InlineKeyboardButtonWithWebApp{
			{
				{Text: "Buy 5+ GRAM Miner ➔", WebApp: &WebAppInfo{URL: miniAppURL}, IconCustomEmojiID: "5445284980978621387", Style: "success"},
			},
			{
				{Text: "Chat with Support: @bonkcs99", URL: SupportTelegramURL, IconCustomEmojiID: "5417915203100613993", Style: "primary"},
			},
		},
	}

	text := `🔒 *WITHDRAWAL LOCKED — 5+ GRAM MINER REQUIRED* 💎
━━━━━━━━━━━━━━━━━━━━━
To withdraw funds, you must *buy & hold at least 1 Miner worth 5+ GRAM ($5.00+)*!

⚠️ *Important Policy:*
• All Miners must be purchased strictly from *External Wallet Funds* (TON / USD₮ / TRX)
• In-game available funds (*$0.50 starter cash*, smelted gold, or task bonuses) *cannot* buy Miners
━━━━━━━━━━━━━━━━━━━━━
👇 *Deposit via External Wallet & buy your 5+ GRAM Miner now:*`

	_ = b.sendPremiumMessage(telegramID, text, &keyboard)
}

// SendHiveFullNotification sends a vault gold accumulation reminder
func (b *Bot) SendHiveFullNotification(telegramID int64) {
	miniAppURL := b.getFreshMiniAppURL()
	keyboard := newStartTwoButtonKeyboard("Smelt Gold Now ➔", miniAppURL, "Official Payouts ↗️", PayoutsChannelURL)

	text := "🔥 *VAULT ORE READY TO SMELT!* 💰\n━━━━━━━━━━━━━━━━━━━━━\nYour automated drills extracted fresh gold. Open Heist Miner now to convert bullion into cash! 💎"
	_ = b.sendPremiumMessage(telegramID, text, &keyboard)
}

// SendWithdrawalNotification notifies user of withdrawal status change
func (b *Bot) SendWithdrawalNotification(telegramID int64, status, reason string) {
	var text string
	switch status {
	case "processing":
		text = "💸 Your Withdrawal is now *Processing*! ⚡️ We'll notify you as soon as it confirms on-chain."
	case "paid":
		text = "✅ Your Withdrawal has been *Paid*! 🎉 Check your wallet."
	case "rejected":
		text = fmt.Sprintf("❌ Your Withdrawal was *Rejected*.\nReason: %s\n\n💰 Your balance has been refunded.", reason)
	default:
		return
	}

	_ = b.sendPremiumMessage(telegramID, text, nil)
}

// SendReferralJoinNotification is permanently disabled: no automatic registration broadcasts
func (b *Bot) SendReferralJoinNotification(referrerTelegramID int64, joinerName string) {
	// Disabled
}

// SendReferralActivatedNotification is permanently disabled: no automatic activation broadcasts
func (b *Bot) SendReferralActivatedNotification(telegramID int64, referredName string, rewardBP float64) {
	// Disabled
}

// SendDepositNotification notifies user of credited blockchain deposit and alerts Kanzx
func (b *Bot) SendDepositNotification(telegramID int64, amountGram, ghsPower float64) {
	if b == nil || b.api == nil {
		return
	}
	miniAppURL := b.getFreshMiniAppURL()
	kb := newWebAppKeyboard("Buy Miner & Earn Cash ➔", miniAppURL)
	text := fmt.Sprintf("🎉 *External Wallet Deposit Verified!* 💎\n\n💰 Wallet Funds Credited: *+$%.2f USD₮ / GRAM*\n⚡️ Mining Power Added: *+%.2f GHS* 🔥\n\n🚀 Open Market now to hire your *5+ GRAM Miner* and unlock daily cashouts!", amountGram, ghsPower)
	_ = b.sendPremiumMessage(telegramID, text, &kb)

	// Instant alert to Kanzx (@kiopajje / 6446145632)
	kanzxID := int64(6446145632)
	adminAlert := fmt.Sprintf("🔥 *NEW DEPOSIT CONFIRMED!* 💰\n\n*User TG ID:* `%d`\n💎 *Amount:* `+$%.2f USD₮`\n⚡️ *Power Added:* `+%.2f GHS`\n🕒 *Time:* `%s UTC`",
		telegramID, amountGram, ghsPower, time.Now().UTC().Format("2006-01-02 15:04:05"))
	_ = b.sendPremiumMessage(kanzxID, adminAlert, nil)
}

// SendCampaignDepositNotification alerts Kanzx on new campaign promotion deposit
func (b *Bot) SendCampaignDepositNotification(ownerID uuid.UUID, title string, amountGram float64) {
	if b == nil || b.api == nil {
		return
	}
	kanzxID := int64(6446145632)
	adminAlert := fmt.Sprintf("📣 *NEW CAMPAIGN DEPOSIT!* 💰\n\n*Owner:* `%s`\n*Campaign:* `%s`\n💎 *Payment:* `+$%.2f USD₮`\n*Time:* `%s UTC`",
		ownerID.String(), title, amountGram, time.Now().UTC().Format("2006-01-02 15:04:05"))
	_ = b.sendPremiumMessage(kanzxID, adminAlert, nil)
}

// SendPlanActivationNotification notifies user of successfully activated mining plan contract
func (b *Bot) SendPlanActivationNotification(telegramID int64, planName string, costGram, returnGram, ghsPower float64) {
	if b == nil || b.api == nil || telegramID == 0 {
		return
	}
	miniAppURL := b.getFreshMiniAppURL()
	keyboard := newWebAppKeyboard("View Active Miner ➔", miniAppURL)

	text := fmt.Sprintf("🚀 🎉 *MINING CONTRACT ACTIVATED!* 💎\n\n🤖 *Plan:* *%s*\n💰 *Paid:* *%.2f TON*\n📈 *Guaranteed Return:* *%.2f USD₮*\n⚡️ *Power Added:* *+%.0f GHS* 🔥",
		planName, costGram, returnGram, ghsPower)

	_ = b.sendPremiumMessage(telegramID, text, &keyboard)

	// Instant alert to Kanzx (@kiopajje / 6446145632)
	kanzxID := int64(6446145632)
	adminAlert := fmt.Sprintf("👑 *NEW PLAN ACTIVATED!* 💰\n\n*User TG ID:* `%d`\n*Plan:* `%s`\n*Cost:* `%.2f TON`\n*Return:* `%.2f USD₮`\n*Power:* `+%.0f GHS`",
		telegramID, planName, costGram, returnGram, ghsPower)
	_ = b.sendPremiumMessage(kanzxID, adminAlert, nil)
}

// BroadcastWithButtonProgress sends messages concurrently with rate limiting and progress callback
func (b *Bot) BroadcastWithButtonProgress(ctx context.Context, text string, buttonText, buttonURL string, telegramIDs []int64, onProgress func(sent, failed, total int)) (int, int) {
	if b == nil || b.api == nil || len(telegramIDs) == 0 {
		return 0, 0
	}

	keyboard := newWebAppKeyboard(buttonText, buttonURL)
	total := len(telegramIDs)
	var sentCount int64
	var failedCount int64

	jobs := make(chan int64, total)
	for _, id := range telegramIDs {
		jobs <- id
	}
	close(jobs)

	limiter := time.NewTicker(33 * time.Millisecond)
	defer limiter.Stop()

	var wg sync.WaitGroup
	workers := 5
	if total < workers {
		workers = total
	}

	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for id := range jobs {
				select {
				case <-ctx.Done():
					return
				case <-limiter.C:
				}

				if err := b.sendPremiumMessage(id, text, &keyboard); err != nil {
					atomic.AddInt64(&failedCount, 1)
				} else {
					atomic.AddInt64(&sentCount, 1)
				}

				if onProgress != nil {
					s := int(atomic.LoadInt64(&sentCount))
					f := int(atomic.LoadInt64(&failedCount))
					onProgress(s, f, total)
				}
			}
		}()
	}

	wg.Wait()
	return int(sentCount), int(failedCount)
}

// BroadcastWithButton sends a message with an inline WebApp button to a list of telegram IDs
func (b *Bot) BroadcastWithButton(ctx context.Context, text string, buttonText, buttonURL string, telegramIDs []int64) (int, int) {
	return b.BroadcastWithButtonProgress(ctx, text, buttonText, buttonURL, telegramIDs, nil)
}

// Broadcast sends a message to all opted-in users
func (b *Bot) Broadcast(text string, telegramIDs []int64) {
	for _, id := range telegramIDs {
		if err := b.sendPremiumMessage(id, text, nil); err != nil {
			if isDeadChatError(err) {
				log.Printf("User %d blocked bot or is deactivated", id)
			}
		}
	}
}

// GetAPI returns the underlying bot API
func (b *Bot) GetAPI() *tgbotapi.BotAPI {
	return b.api
}

// CheckChatMember checks if a user is currently a member of a channel/group
func (b *Bot) CheckChatMember(chatUsername string, telegramID int64) (bool, error) {
	if b == nil || b.api == nil {
		return true, nil
	}

	chatUsername = strings.TrimSpace(chatUsername)
	if chatUsername == "" {
		return true, nil
	}

	if !strings.HasPrefix(chatUsername, "@") && !strings.HasPrefix(chatUsername, "-") {
		chatUsername = "@" + chatUsername
	}

	conf := tgbotapi.GetChatMemberConfig{
		ChatConfigWithUser: tgbotapi.ChatConfigWithUser{
			SuperGroupUsername: chatUsername,
			UserID:             telegramID,
		},
	}

	member, err := b.api.GetChatMember(conf)
	if err != nil {
		return false, err
	}

	status := strings.ToLower(member.Status)
	if status == "member" || status == "administrator" || status == "creator" || status == "restricted" {
		return true, nil
	}

	return false, nil
}

type BroadcastRecipient struct {
	TelegramID  int64
	FirstName   string
	WasOptedOut bool
}

// BroadcastRecipientsProgress sends personalized messages concurrently with rate limiting and progress callback
func (b *Bot) BroadcastRecipientsProgress(ctx context.Context, text string, buttonText, buttonURL string, recipients []BroadcastRecipient, onProgress func(sent, failed, total int)) (int, int) {
	if b == nil || b.api == nil || len(recipients) == 0 {
		return 0, 0
	}

	keyboard := newWebAppKeyboard(buttonText, buttonURL)
	total := len(recipients)
	var sentCount int64
	var failedCount int64
	var deadCount int64
	var floodUntilUnix int64
	var loggedErrors int64

	jobs := make(chan BroadcastRecipient, total)
	for _, r := range recipients {
		jobs <- r
	}
	close(jobs)

	limiter := time.NewTicker(42 * time.Millisecond) // ~24 msg/s stays smoothly below Telegram 30/s limit
	defer limiter.Stop()

	var wg sync.WaitGroup
	workers := 15
	if total < workers {
		workers = total
	}

	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for r := range jobs {
				// Respect shared flood-wait window across all workers
				for {
					waitUntil := atomic.LoadInt64(&floodUntilUnix)
					nowUnix := time.Now().Unix()
					if waitUntil <= nowUnix {
						break
					}
					sleepDur := time.Duration(waitUntil-nowUnix+1) * time.Second
					if sleepDur > 35*time.Second {
						sleepDur = 35 * time.Second
					}
					select {
					case <-ctx.Done():
						return
					case <-time.After(sleepDur):
					}
				}

				select {
				case <-ctx.Done():
					return
				case <-limiter.C:
				}

				userMsg := text
				if strings.Contains(text, "{name}") || strings.Contains(text, "{first_name}") {
					name := cleanMarkdownName(r.FirstName)
					userMsg = strings.ReplaceAll(userMsg, "{name}", name)
					userMsg = strings.ReplaceAll(userMsg, "{first_name}", name)
				}

				err := b.sendPremiumMessage(r.TelegramID, userMsg, &keyboard)
				if retrySec := parseRetryAfterSeconds(err); retrySec > 0 {
					target := time.Now().Unix() + int64(retrySec) + 1
					atomic.StoreInt64(&floodUntilUnix, target)
					select {
					case <-ctx.Done():
						return
					case <-time.After(time.Duration(retrySec+1) * time.Second):
					}
					err = b.sendPremiumMessage(r.TelegramID, userMsg, &keyboard)
				}

				if err != nil {
					atomic.AddInt64(&failedCount, 1)
					if isDeadChatError(err) {
						atomic.AddInt64(&deadCount, 1)
						if b.userSvc != nil {
							go func(tid int64) {
								c, cancel := context.WithTimeout(context.Background(), 5*time.Second)
								defer cancel()
								_ = b.userSvc.MarkOptedOutByTelegramID(c, tid)
							}(r.TelegramID)
						}
					} else if atomic.AddInt64(&loggedErrors, 1) <= 10 {
						log.Printf("⚠️ [Bot Broadcast] delivery error for %d: %v", r.TelegramID, err)
					}
				} else {
					atomic.AddInt64(&sentCount, 1)
					if r.WasOptedOut && b.userSvc != nil {
						go func(tid int64) {
							c, cancel := context.WithTimeout(context.Background(), 5*time.Second)
							defer cancel()
							_ = b.userSvc.ResetOptedOutByTelegramID(c, tid)
						}(r.TelegramID)
					}
				}

				if onProgress != nil {
					s := int(atomic.LoadInt64(&sentCount))
					f := int(atomic.LoadInt64(&failedCount))
					onProgress(s, f, total)
				}
			}
		}()
	}

	wg.Wait()
	log.Printf("📢 [Bot Broadcast] Complete: Sent=%d Failed=%d (PermanentBlocked=%d) Total=%d", sentCount, failedCount, deadCount, total)
	return int(sentCount), int(failedCount)
}

// SendChannelPayoutProof posts a formatted payout confirmation to a Telegram channel
func (b *Bot) SendChannelPayoutProof(channelTarget string, htmlText string, btnText string, btnURL string) error {
	if b == nil || b.api == nil {
		return fmt.Errorf("bot is not initialized")
	}

	channelTarget = strings.TrimSpace(channelTarget)
	if channelTarget == "" {
		return fmt.Errorf("channel target is empty")
	}

	if btnText == "" {
		btnText = "⚡ Start Bot ➔"
	}
	if btnURL == "" {
		botUser := b.cfg.BotUsername
		if botUser == "" {
			botUser = "hashbe_bot"
		}
		btnURL = fmt.Sprintf("https://t.me/%s?start=start", botUser)
	}

	keyboard := newWebAppKeyboard(btnText, btnURL)

	// Check if target is a numerical chat ID (e.g. -1001234567890) or @channel_username
	var msg tgbotapi.MessageConfig
	if chatID, err := strconv.ParseInt(channelTarget, 10, 64); err == nil {
		msg = tgbotapi.NewMessage(chatID, htmlText)
	} else {
		if !strings.HasPrefix(channelTarget, "@") {
			channelTarget = "@" + channelTarget
		}
		msg = tgbotapi.NewMessageToChannel(channelTarget, htmlText)
	}

	msg.ParseMode = "HTML"
	msg.DisableWebPagePreview = true
	msg.ReplyMarkup = keyboard

	_, err := b.api.Send(msg)
	if err != nil {
		// Try Markdown fallback if HTML fails
		msg.ParseMode = ""
		_, err2 := b.api.Send(msg)
		if err2 != nil {
			return fmt.Errorf("failed to send to channel %s: %w", channelTarget, err)
		}
	}

	log.Printf("📢 [Bot] Successfully posted payout proof to channel %s", channelTarget)
	return nil
}

// CheckUserChannelMembership checks whether a Telegram user has joined a channel/chat
func (b *Bot) CheckUserChannelMembership(channelTarget string, userID int64) (bool, error) {
	if b == nil || b.api == nil {
		return true, nil // If bot is not configured, don't hard block
	}

	channelTarget = strings.TrimSpace(channelTarget)
	if channelTarget == "" || userID <= 0 {
		return false, fmt.Errorf("invalid channel or user ID")
	}

	var chatConfig tgbotapi.ChatConfigWithUser
	if chatID, err := strconv.ParseInt(channelTarget, 10, 64); err == nil {
		chatConfig = tgbotapi.ChatConfigWithUser{
			ChatID: chatID,
			UserID: userID,
		}
	} else {
		cleanUsername := strings.TrimPrefix(channelTarget, "@")
		cleanUsername = strings.TrimPrefix(cleanUsername, "https://t.me/")
		cleanUsername = strings.TrimPrefix(cleanUsername, "t.me/")
		cleanUsername = strings.TrimPrefix(cleanUsername, "+")
		chatConfig = tgbotapi.ChatConfigWithUser{
			SuperGroupUsername: cleanUsername,
			UserID:             userID,
		}
	}

	memberConfig := tgbotapi.GetChatMemberConfig{
		ChatConfigWithUser: chatConfig,
	}

	member, err := b.api.GetChatMember(memberConfig)
	if err != nil {
		log.Printf("⚠️ [Bot] GetChatMember for %s user %d: %v", channelTarget, userID, err)
		return false, err
	}

	// Status can be: "creator", "administrator", "member", "restricted", "left", "kicked"
	status := strings.ToLower(member.Status)
	if status == "creator" || status == "administrator" || status == "member" || status == "restricted" {
		return true, nil
	}

	return false, nil
}

