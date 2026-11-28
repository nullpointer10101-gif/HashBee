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
	Text   string      `json:"text"`
	URL    string      `json:"url,omitempty"`
	WebApp *WebAppInfo `json:"web_app,omitempty"`
}

type InlineKeyboardMarkupCustom struct {
	InlineKeyboard [][]InlineKeyboardButtonWithWebApp `json:"inline_keyboard"`
}

const PayoutsChannelURL = "https://t.me/HashBeePayouts"
const SupportTelegramURL = "https://t.me/bonkcs99"

func newStartTwoButtonKeyboard(appBtnText, appURL, payoutBtnText, payoutURL string) InlineKeyboardMarkupCustom {
	appBtnText = strings.TrimSpace(appBtnText)
	if appBtnText == "" {
		appBtnText = "🔨 Launch Heist Miner"
	}
	appURL = strings.TrimSpace(appURL)
	if appURL == "" {
		appURL = "https://miniapp-five-topaz.vercel.app"
	}
	payoutBtnText = strings.TrimSpace(payoutBtnText)
	if payoutBtnText == "" {
		payoutBtnText = "💸 Join Payouts Channel ↗️"
	}
	payoutURL = strings.TrimSpace(payoutURL)
	if payoutURL == "" {
		payoutURL = PayoutsChannelURL
	}

	appBtn := InlineKeyboardButtonWithWebApp{
		Text: appBtnText,
	}
	if strings.HasPrefix(appURL, "https://t.me/") || strings.HasPrefix(appURL, "http://t.me/") {
		appBtn.URL = appURL
	} else {
		appBtn.WebApp = &WebAppInfo{URL: appURL}
	}

	payoutBtn := InlineKeyboardButtonWithWebApp{
		Text: payoutBtnText,
		URL:  payoutURL,
	}

	supportBtn := InlineKeyboardButtonWithWebApp{
		Text: "💬 🪄 Support: @bonkcs99 💎",
		URL:  SupportTelegramURL,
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
		text = "🔨 Play Heist Miner"
	}
	url = strings.TrimSpace(url)
	if url == "" {
		url = "https://miniapp-five-topaz.vercel.app"
	}

	btn := InlineKeyboardButtonWithWebApp{
		Text: text,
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
		cmdsPayload := `{"commands":[{"command":"start","description":"🔨 Launch Heist Miner Mini App"},{"command":"support","description":"💬 24/7 VIP Support (@bonkcs99)"},{"command":"balance","description":"💰 View your Gold & Cash Balance"},{"command":"help","description":"📖 Heist Guide & Safecracker Manual"}]}`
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
	if !msg.IsCommand() {
		return
	}

	switch msg.Command() {
	case "start":
		b.handleStart(msg)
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

	keyboard := newStartTwoButtonKeyboard("🪄 🔨 Launch Heist Miner 🚀", appURLWithRef, "💸 Official Payouts Channel ↗️", PayoutsChannelURL)

	cleanName := cleanMarkdownName(firstName)
	welcomeText := fmt.Sprintf(`🚀 🪄 🎉 *HEIST MINER* 🔨 💰 💎
━━━━━━━━━━━━━━━━━━━━━
🎉 🪄 *Vault Access Granted, %s! Starter Gift Ready:*

💰 🪄 *+$0.50* Free Cashout Balance 💎
🔋 ⚡ *+50,000 kWh* Drill Battery Pack 🔥
🔨 🪄 *+1 Free* Cyber Drill Operative 🚀

⛏️ *Automated gold drilling is active 24/7.*
Smelt vault bullion into real cash & withdraw instantly to *TON, USD₮, or TRX*!`, cleanName)

	if referrerTelegramID != nil && *referrerTelegramID != 0 {
		welcomeText += fmt.Sprintf("\n\n🤝 *Syndicate Boost:* You were recruited by operative `%d`! Starter hashrate boosted.", *referrerTelegramID)
	}

	welcomeText += "\n━━━━━━━━━━━━━━━━━━━━━\n👇 *Tap below to launch Heist Miner & start drilling:*"

	reply := tgbotapi.NewMessage(telegramID, welcomeText)
	reply.ParseMode = "Markdown"
	reply.DisableWebPagePreview = true
	reply.ReplyMarkup = keyboard

	if _, err := b.api.Send(reply); err != nil {
		plainReply := tgbotapi.NewMessage(telegramID, welcomeText)
		plainReply.DisableWebPagePreview = true
		plainReply.ReplyMarkup = keyboard
		_, _ = b.api.Send(plainReply)
	}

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
					btnText = "🔨 Play Heist Miner"
				}
				btnURL, _ := b.settings.Get(ctx, "active_broadcast_button_url")
				if btnURL == "" {
					btnURL = appURLWithRef
				}

				userMsg := strings.ReplaceAll(activeMsg, "{name}", cleanName)
				userMsg = strings.ReplaceAll(userMsg, "{first_name}", cleanName)

				hMsg := tgbotapi.NewMessage(telegramID, userMsg)
				hMsg.ParseMode = "Markdown"
				hMsg.DisableWebPagePreview = true
				hMsg.ReplyMarkup = newWebAppKeyboard(btnText, btnURL)
				if _, err := b.api.Send(hMsg); err != nil {
					hMsgPlain := tgbotapi.NewMessage(telegramID, userMsg)
					hMsgPlain.DisableWebPagePreview = true
					hMsgPlain.ReplyMarkup = newWebAppKeyboard(btnText, btnURL)
					_, _ = b.api.Send(hMsgPlain)
				}
			}
		}()
	}
}

func (b *Bot) handleSupport(msg *tgbotapi.Message) {
	text := `💬 🪄 *HEIST MINER — 24/7 VIP SUPPORT* 🚀 💎
━━━━━━━━━━━━━━━━━━━━━
Need assistance with deposits, withdrawals, mining contracts, or account settings?

Our official support team is online 24/7 for 1-on-1 direct help.

👉 *Telegram Support:* [@bonkcs99](https://t.me/bonkcs99) 🪄 ⚡
━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to message Support directly:*`

	miniAppURL := b.getFreshMiniAppURL()
	keyboard := InlineKeyboardMarkupCustom{
		InlineKeyboard: [][]InlineKeyboardButtonWithWebApp{
			{
				{Text: "💬 🪄 Chat with Support: @bonkcs99 ➔ 🚀", URL: SupportTelegramURL},
			},
			{
				{Text: "🪄 🔨 Launch Heist Miner 💎", WebApp: &WebAppInfo{URL: miniAppURL}},
			},
		},
	}

	reply := tgbotapi.NewMessage(msg.Chat.ID, text)
	reply.ParseMode = "Markdown"
	reply.DisableWebPagePreview = true
	reply.ReplyMarkup = keyboard
	b.api.Send(reply)
}

func (b *Bot) handleHelp(msg *tgbotapi.Message) {
	text := `🚀 🪄 🔨 *HEIST MINER — OPERATIVE MANUAL* 💎 ⚡
━━━━━━━━━━━━━━━━━━━━━
*1. Safecrackers (Crew)* 🥷 🪄
Hire cyber drillers to extract gold bars from the vault 24/7. More crew = higher daily USD yield! 🔥

*2. Auxiliary Power Grid* 🔋 ⚡
Drills need battery power to run. Claim free energy via the 7-day login streak or top up with bulk power packs!

*3. Bullion Smelting* 🪙 💰
Tap 'Smelt Gold' in the vault to convert your raw gold ore into real withdrawable cash balance ($1.00 = 100k Gold) 💎

*4. Syndicate Commissions* 👥 🪄
Share your unique invite link. Earn a *10% lifetime cut* on every operative hire & battery purchase, plus an instant *$0.02 bonus* on their first recruit hire! 💸

*5. Proofs & Withdrawals* 💵 ⚡
Cash out directly in TON, USD₮, or TRX from $1.00 USD with zero fees! 🚀

*6. 24/7 VIP Support* 💬 🪄
Direct 1-on-1 assistance: message [@bonkcs99](https://t.me/bonkcs99) anytime! 💎
━━━━━━━━━━━━━━━━━━━━━
👇 *Launch the app, contact support, or view payout proofs:*`

	miniAppURL := b.getFreshMiniAppURL()
	keyboard := newStartTwoButtonKeyboard("🔨 Launch Heist Miner", miniAppURL, "💸 Official Payouts Channel ↗️", PayoutsChannelURL)

	reply := tgbotapi.NewMessage(msg.Chat.ID, text)
	reply.ParseMode = "Markdown"
	reply.DisableWebPagePreview = true
	reply.ReplyMarkup = keyboard
	b.api.Send(reply)
}

func (b *Bot) handleBalance(msg *tgbotapi.Message) {
	miniAppURL := b.getFreshMiniAppURL()
	keyboard := newStartTwoButtonKeyboard("🔨 Launch Heist Miner", miniAppURL, "💸 Official Payouts Channel ↗️", PayoutsChannelURL)

	user, err := b.userSvc.GetByTelegramID(context.Background(), msg.From.ID)
	if err != nil {
		reply := tgbotapi.NewMessage(msg.Chat.ID, "You don't have an operative account yet. Tap below to launch Heist Miner and claim your free starter crew!")
		reply.ReplyMarkup = keyboard
		b.api.Send(reply)
		return
	}

	text := fmt.Sprintf(`🚀 🪄 🔨 *YOUR HEIST MINER TELEMETRY* 💎 ⚡
━━━━━━━━━━━━━━━━━━━━━
💰 🪄 Available Balance: *$%.4f USD* 💎
⚡ 🪄 Drill Hashrate: *%.1f GHS* 🔥
🔋 🪄 Active Operatives: *1+ Deployed* 🚀
🔥 🪄 Login Streak: *%d days* ⚡

Smelt your accumulated gold ore and check your vault drills:`, user.HoneyBalance, user.BP, user.StreakCount)

	reply := tgbotapi.NewMessage(msg.Chat.ID, text)
	reply.ParseMode = "Markdown"
	reply.ReplyMarkup = keyboard
	b.api.Send(reply)
}

// SendHiveFullNotification sends a vault gold accumulation reminder
func (b *Bot) SendHiveFullNotification(telegramID int64) {
	miniAppURL := b.getFreshMiniAppURL()
	keyboard := newStartTwoButtonKeyboard("🔨 Launch Heist Miner", miniAppURL, "💸 Live Payout Proofs ↗️", PayoutsChannelURL)

	text := "🔨 *YOUR VAULT ORE IS OVERFLOWING!*\n━━━━━━━━━━━━━━━━━━━━━\nYour automated safecracker drills have hit rich bullion veins. Open Heist Miner now to smelt your gold into real USD balance!"
	msg := tgbotapi.NewMessage(telegramID, text)
	msg.ParseMode = "Markdown"
	msg.ReplyMarkup = keyboard
	b.api.Send(msg)
}

// SendWithdrawalNotification notifies user of withdrawal status change
func (b *Bot) SendWithdrawalNotification(telegramID int64, status, reason string) {
	var text string
	switch status {
	case "processing":
		text = "💸 Your Withdrawal request is now *Processing*. We'll notify you when it's paid!"
	case "paid":
		text = "✅ Your Withdrawal has been *Paid*! Check your wallet."
	case "rejected":
		text = fmt.Sprintf("❌ Your Withdrawal was *Rejected*.\nReason: %s\n\nYour balance has been refunded.", reason)
	default:
		return
	}

	msg := tgbotapi.NewMessage(telegramID, text)
	msg.ParseMode = "Markdown"
	b.api.Send(msg)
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
	text := fmt.Sprintf("🎉 *Deposit Received & Verified!*\n\n💎 Deposited: *+$%.2f USD₮*\n⚡ Auxiliary Power & Drill Speed Credited!* ⚡\n\nYour safecrackers are drilling at the upgraded rate 24/7! 🔨", amountGram, ghsPower)
	msg := tgbotapi.NewMessage(telegramID, text)
	msg.ParseMode = "Markdown"
	b.api.Send(msg)

	// Instant alert to Kanzx (@kiopajje / 6446145632)
	kanzxID := int64(6446145632)
	adminAlert := fmt.Sprintf("🚨 *NEW DEPOSIT CONFIRMED!*\n\n👤 *User TG ID:* `%d`\n💎 *Amount:* `+$%.2f USD₮`\n⚡ *Mining Power Added:* `+%.2f GHS`\n⏰ *Time:* `%s UTC`",
		telegramID, amountGram, ghsPower, time.Now().UTC().Format("2006-01-02 15:04:05"))
	adminMsg := tgbotapi.NewMessage(kanzxID, adminAlert)
	adminMsg.ParseMode = "Markdown"
	b.api.Send(adminMsg)
}

// SendCampaignDepositNotification alerts Kanzx on new campaign promotion deposit
func (b *Bot) SendCampaignDepositNotification(ownerID uuid.UUID, title string, amountGram float64) {
	if b == nil || b.api == nil {
		return
	}
	kanzxID := int64(6446145632)
	adminAlert := fmt.Sprintf("📢 *NEW CAMPAIGN DEPOSIT CONFIRMED!*\n\n🆔 *Owner UUID:* `%s`\n🎯 *Campaign:* `%s`\n💎 *Payment:* `+$%.2f USD₮`\n⏰ *Time:* `%s UTC`",
		ownerID.String(), title, amountGram, time.Now().UTC().Format("2006-01-02 15:04:05"))
	adminMsg := tgbotapi.NewMessage(kanzxID, adminAlert)
	adminMsg.ParseMode = "Markdown"
	b.api.Send(adminMsg)
}

// SendPlanActivationNotification notifies user of successfully activated mining plan contract
func (b *Bot) SendPlanActivationNotification(telegramID int64, planName string, costGram, returnGram, ghsPower float64) {
	if b == nil || b.api == nil || telegramID == 0 {
		return
	}
	miniAppURL := b.getFreshMiniAppURL()
	keyboard := newWebAppKeyboard("🤖 View Active Miner", miniAppURL)

	text := fmt.Sprintf("🎉 *MINING CONTRACT ACTIVATED!* 💎\n\n🤖 *NFT Miner:* *%s*\n💰 *Paid:* *%.2f TON*\n📈 *Guaranteed Return:* *%.2f USD₮*\n⚡ *Mining Power Added:* *+%.0f GHS*\n⏱️ *Duration:* *24 Hours (Guaranteed Settlement)*\n\nYour miner is accumulating rewards 24/7! Open the app anytime to track your contract.",
		planName, costGram, returnGram, ghsPower)

	msg := tgbotapi.NewMessage(telegramID, text)
	msg.ParseMode = "Markdown"
	msg.ReplyMarkup = keyboard
	b.api.Send(msg)

	// Instant alert to Kanzx (@kiopajje / 6446145632)
	kanzxID := int64(6446145632)
	adminAlert := fmt.Sprintf("🚨 *NEW PLAN CONTRACT ACTIVATED!*\n\n👤 *User TG ID:* `%d`\n🤖 *Plan:* `%s`\n💰 *Cost:* `%.2f TON`\n📈 *Return:* `%.2f USD₮`\n⚡ *Power Added:* `+%.0f GHS`\n⏰ *Time:* `%s UTC`",
		telegramID, planName, costGram, returnGram, ghsPower, time.Now().UTC().Format("2006-01-02 15:04:05"))
	adminMsg := tgbotapi.NewMessage(kanzxID, adminAlert)
	adminMsg.ParseMode = "Markdown"
	b.api.Send(adminMsg)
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

				msg := tgbotapi.NewMessage(id, text)
				msg.ParseMode = "Markdown"
				msg.DisableWebPagePreview = true
				msg.ReplyMarkup = keyboard

				if _, err := b.api.Send(msg); err != nil {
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
		msg := tgbotapi.NewMessage(id, text)
		msg.ParseMode = "Markdown"
		msg.DisableWebPagePreview = true
		if _, err := b.api.Send(msg); err != nil {
			if strings.Contains(err.Error(), "blocked") || strings.Contains(err.Error(), "deactivated") {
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
	TelegramID int64
	FirstName  string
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

	jobs := make(chan BroadcastRecipient, total)
	for _, r := range recipients {
		jobs <- r
	}
	close(jobs)

	limiter := time.NewTicker(33 * time.Millisecond)
	defer limiter.Stop()

	var wg sync.WaitGroup
	workers := 25
	if total < workers {
		workers = total
	}

	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for r := range jobs {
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

				msg := tgbotapi.NewMessage(r.TelegramID, userMsg)
				msg.ParseMode = "Markdown"
				msg.DisableWebPagePreview = true
				msg.ReplyMarkup = keyboard

				if _, err := b.api.Send(msg); err != nil {
					errMsg := strings.ToLower(err.Error())
					if strings.Contains(errMsg, "blocked by the user") ||
						strings.Contains(errMsg, "user is deactivated") ||
						strings.Contains(errMsg, "chat not found") ||
						strings.Contains(errMsg, "bot was kicked") ||
						strings.Contains(errMsg, "bot was blocked") {
						atomic.AddInt64(&failedCount, 1)
						if b.userSvc != nil {
							go func(tid int64) {
								c, cancel := context.WithTimeout(context.Background(), 5*time.Second)
								defer cancel()
								_ = b.userSvc.MarkOptedOutByTelegramID(c, tid)
							}(r.TelegramID)
						}
					} else if strings.Contains(errMsg, "can't parse entities") {
						// Only retry plain text if Markdown entity parsing specifically failed
						msgPlain := tgbotapi.NewMessage(r.TelegramID, userMsg)
						msgPlain.DisableWebPagePreview = true
						msgPlain.ReplyMarkup = keyboard
						if _, err2 := b.api.Send(msgPlain); err2 != nil {
							atomic.AddInt64(&failedCount, 1)
						} else {
							atomic.AddInt64(&sentCount, 1)
						}
					} else if strings.Contains(errMsg, "too many requests") || strings.Contains(errMsg, "retry after") {
						time.Sleep(1 * time.Second)
						if _, err2 := b.api.Send(msg); err2 == nil {
							atomic.AddInt64(&sentCount, 1)
						} else {
							atomic.AddInt64(&failedCount, 1)
						}
					} else {
						atomic.AddInt64(&failedCount, 1)
					}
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

