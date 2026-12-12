const fs = require('fs');
const path = require('path');

// 1. Update backend/internal/handlers/admin_handler.go
const goHandlerPath = path.join(__dirname, '../backend/internal/handlers/admin_handler.go');
if (fs.existsSync(goHandlerPath)) {
  let content = fs.readFileSync(goHandlerPath, 'utf8');

  const startIdx = content.indexOf('var RotatingBroadcastTemplates = []AutoBroadcastTemplate{');
  const endIdx = content.indexOf('\n}\n\n// Helper to pick random template', startIdx);

  if (startIdx !== -1 && endIdx !== -1) {
    const newTemplatesGo = `var RotatingBroadcastTemplates = []AutoBroadcastTemplate{
	{
		Key: "daily_cash_passive_yield",
		Message: \`🚀 🪄 🎉 *DAILY PASSIVE CASHOUTS: START DRILLING TODAY!* ⚡ 💎
━━━━━━━━━━━━━━━━━━━━━
Hey {name}, your cyber mining rigs are ready to generate daily cash:

🪄 *DAILY CASH YIELD*: Earn *10% – 15% Daily Returns* on active operatives! 🔥
💵 *MINIMUM CASHOUT*: Withdraw from just *$0.50 USD*! 💎
⚡ *INSTANT PAYMENTS*: 100% verified settlements in *TON, USD₮ & TRX* 💸
🛡️ *ZERO FEES*: Instant admin-verified blockchain payouts with 0% cut! ✨
🎁 *FREE STARTER GIFT*: +$0.50 cash balance & battery pack waiting! 🪙

━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to activate drills & collect your daily cash:*\`,
		ButtonText: "🪄 💸 Start Earning Daily Cash ➔ 🚀",
		ButtonURL:  "https://miniapp-five-topaz.vercel.app",
	},
	{
		Key: "instant_payout_verified",
		Message: \`🚀 🪄 💎 *INSTANT PAYOUT SYSTEM LIVE: WITHDRAW TODAY!* ⚡ 💸
━━━━━━━━━━━━━━━━━━━━━
All operative withdrawal pipelines are processing at maximum speed:

💰 🪄 *LOWEST CASHOUT*: Request payout from just *$0.50 USD*! 💎
⚡ 🪄 *ADMIN VERIFIED*: Direct on-chain transfers delivered in minutes 🔥
🚀 🪄 *MULTI-CHAIN*: Withdraw instantly in *TON*, *USD₮ (TON)*, or *TRX* ✨
🔥 🪄 *DAILY EXTRACTION*: Re-invest your smelted gold to multiply daily income! 👑

━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to open your wallet & request cashout:*\`,
		ButtonText: "💎 🪄 Open Wallet & Cash Out ➔ ⚡",
		ButtonURL:  "https://miniapp-five-topaz.vercel.app",
	},
	{
		Key: "vault_gold_smelt",
		Message: \`🚀 🪄 🔥 *GOLD VEIN STRIKE: SMELT YOUR VAULT BULLION!* 🪙 ⚡
━━━━━━━━━━━━━━━━━━━━━
Your cyber drills have extracted bullion from the central vault:

🪙 🪄 *Gold Stash Ready*: Smelt raw gold directly into withdrawable USD 💎
💵 🪄 *Fixed Exchange Rate*: 100,000 Gold = $1.00 USD 🔥
⚡ 🪄 Fast cashout settlements in TON, USD₮ & TRX 💸
🛡️ 🪄 Zero platform withdrawal fees ✨

━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to smelt your gold into real cash:*\`,
		ButtonText: "🔥 🪄 Smelt Gold Into Cash ➔ 💰",
		ButtonURL:  "https://miniapp-five-topaz.vercel.app",
	},
	{
		Key: "battery_power_drop",
		Message: \`🚀 🪄 🔋 *GENERATOR POWER DROP: RECHARGE DRILLS NOW!* ⚡ 🔥
━━━━━━━━━━━━━━━━━━━━━
Don't let your drills stop — hackers only drill while power is live:

⚡ 🪄 *Auxiliary Battery Grid*: Keep generators humming 24/7 🔋
🛑 🪄 *No Power = No Gold*: Check your remaining battery runtime 🔥
🎁 🪄 *7-Day Drops*: Claim free daily energy packs every 24 hours! 💎

━━━━━━━━━━━━━━━━━━━━━
👇 *Check battery level & keep drills online:*\`,
		ButtonText: "⚡ 🪄 Check Generator & Drill ➔ 🚀",
		ButtonURL:  "https://miniapp-five-topaz.vercel.app",
	},
	{
		Key: "safecracker_hire",
		Message: \`🚀 🪄 🥷 *EXPAND YOUR DRILL CREW: BLACK MARKET RESTOCKED!* 🛒 🔨
━━━━━━━━━━━━━━━━━━━━━
Hire elite safecrackers to drill gold from the cyber vault 24/7:

🥷 🪄 *Lockpick Rookie*: $0.50 (5,000 Gold/day • 10% daily yield) 🔥
🤖 🪄 *Cyber Specialist*: $1.00 (10,000 Gold/day • 10% daily yield) ⚡
⚡ 🪄 *Neural Hacker*: $2.50 (27,500 Gold/day • 11% daily yield) 💎
👑 🪄 *Master Infiltrator*: $5.00 (55,000 Gold/day • 11% daily yield) 🚀

━━━━━━━━━━━━━━━━━━━━━
👇 *Hire operatives to multiply your 24/7 income:*\`,
		ButtonText: "🥷 🪄 Hire Drill Operatives ➔ 💎",
		ButtonURL:  "https://miniapp-five-topaz.vercel.app",
	},
	{
		Key: "syndicate_commissions",
		Message: \`🚀 🪄 👥 *BUILD YOUR SYNDICATE: EARN 10% CUT FOR LIFE!* 💎 ⚡
━━━━━━━━━━━━━━━━━━━━━
Recruit friends into your heist squad and stack permanent passive cuts:

💰 🪄 *10% Cash Cut* on every safecracker operative they hire 💎
🔋 🪄 *10% Cash Cut* on every battery pack they purchase ⚡
🎁 🪄 *$0.02 Instant Cash Bounty* on their first recruit hire 🔥
👛 🪄 Directly claimable into your main cash balance! 💸

━━━━━━━━━━━━━━━━━━━━━
👇 *Copy invite link & grow your Syndicate:*\`,
		ButtonText: "👥 🪄 Recruit Syndicate Crew ➔ 🚀",
		ButtonURL:  "https://miniapp-five-topaz.vercel.app",
	},
	{
		Key: "withdraw_proof_alert",
		Message: \`🚀 🪄 💸 *HEIST MINER CASHOUTS COMPLETE: ALL PROOFS POSTED!* 💎 ⚡
━━━━━━━━━━━━━━━━━━━━━
All pending operative withdrawals have been verified on-chain:

🚀 🪄 Withdraw in *TON*, *USD₮ (TON)*, or *TRX (TRON)* 💎
🔎 🪄 Live multi-chain transaction proofs in @HashBeePayouts 🔥
💰 🪄 Minimum withdrawal: *$1.00 USD* with zero fees! 💸

━━━━━━━━━━━━━━━━━━━━━
👇 *Open wallet & request cashout:*\`,
		ButtonText: "💸 🪄 Withdraw To Wallet ➔ 💎",
		ButtonURL:  "https://miniapp-five-topaz.vercel.app",
	},
	{
		Key: "daily_power_streak",
		Message: \`🚀 🪄 🎁 *DAILY GENERATOR DROP READY: CLAIM FREE BATTERY!* ⚡ 💎
━━━━━━━━━━━━━━━━━━━━━
Hey {name}, your 24-hour generator supply drop is ready to collect:

📅 🪄 *Daily Energy Drop*: Claim up to +12,000 kWh free power 🔥
🎁 🪄 *7-Day Streak Bonus*: Unlock free Drill Drone companion! 🚀
⚡ 🪄 Powers your crew to extract gold bars non-stop 💰

━━━━━━━━━━━━━━━━━━━━━
👇 *Claim today's power drop in 1-click:*\`,
		ButtonText: "🎁 🪄 Claim 24H Power Drop ➔ ⚡",
		ButtonURL:  "https://miniapp-five-topaz.vercel.app",
	},
	{
		Key: "fusion_reactor_pack",
		Message: \`🚀 🪄 ⚡ *BEST VALUE: FUSION POWER REACTOR (+2M kWh)!* 🔋 💎
━━━━━━━━━━━━━━━━━━━━━
Never worry about empty generator batteries again:

🔋 🪄 *+2,000,000 kWh Fusion Power Pack* ⚡
⏳ 🪄 Keeps your drill crew running for over *133 Days non-stop!* 🔥
💰 🪄 Massive bulk discount: Only *$3.00 USD* 💎

━━━━━━━━━━━━━━━━━━━━━
👇 *Equip Fusion Reactor in the Black Market:*\`,
		ButtonText: "⚡ 🪄 Get Fusion Reactor ($3.00) ➔ 🚀",
		ButtonURL:  "https://miniapp-five-topaz.vercel.app",
	},
	{
		Key: "heist_leaderboard",
		Message: \`🚀 🪄 🏆 *VAULT HEIST LEADERBOARD: BULLETS & BULLION!* 🏛️ 💎
━━━━━━━━━━━━━━━━━━━━━
Operatives worldwide are cracking the cyber vaults non-stop:

🥇 🪄 Over 100M+ Gold bullion smelted this week 🔥
💵 🪄 Thousands in verified on-chain payouts delivered 💸
🥷 🪄 Stack multiple safecrackers to maximize your daily extraction ⚡

━━━━━━━━━━━━━━━━━━━━━
👇 *Launch Heist Miner & claim your share:*\`,
		ButtonText: "🔨 🪄 Enter The Vault Now ➔ 🚀",
		ButtonURL:  "https://miniapp-five-topaz.vercel.app",
	}`;
    content = content.slice(0, startIdx) + newTemplatesGo + content.slice(endIdx);
    fs.writeFileSync(goHandlerPath, content, 'utf8');
    console.log('✅ Updated RotatingBroadcastTemplates in admin_handler.go');
  }
}

// 2. Update HTML admin files
const htmlTemplatesJS = `const HYPE_TEMPLATES = {
  daily_cash_passive_yield: {
    msg: \`🚀 🪄 🎉 *DAILY PASSIVE CASHOUTS: START DRILLING TODAY!* ⚡ 💎
━━━━━━━━━━━━━━━━━━━━━
Hey {name}, your cyber mining rigs are ready to generate daily cash:

🪄 *DAILY CASH YIELD*: Earn *10% – 15% Daily Returns* on active operatives! 🔥
💵 *MINIMUM CASHOUT*: Withdraw from just *$0.50 USD*! 💎
⚡ *INSTANT PAYMENTS*: 100% verified settlements in *TON, USD₮ & TRX* 💸
🛡️ *ZERO FEES*: Instant admin-verified blockchain payouts with 0% cut! ✨
🎁 *FREE STARTER GIFT*: +$0.50 cash balance & battery pack waiting! 🪙

━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to activate drills & collect your daily cash:*\`,
    btn: '🪄 💸 Start Earning Daily Cash ➔ 🚀'
  },
  instant_payout_verified: {
    msg: \`🚀 🪄 💎 *INSTANT PAYOUT SYSTEM LIVE: WITHDRAW TODAY!* ⚡ 💸
━━━━━━━━━━━━━━━━━━━━━
All operative withdrawal pipelines are processing at maximum speed:

💰 🪄 *LOWEST CASHOUT*: Request payout from just *$0.50 USD*! 💎
⚡ 🪄 *ADMIN VERIFIED*: Direct on-chain transfers delivered in minutes 🔥
🚀 🪄 *MULTI-CHAIN*: Withdraw instantly in *TON*, *USD₮ (TON)*, or *TRX* ✨
🔥 🪄 *DAILY EXTRACTION*: Re-invest your smelted gold to multiply daily income! 👑

━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to open your wallet & request cashout:*\`,
    btn: '💎 🪄 Open Wallet & Cash Out ➔ ⚡'
  },
  vault_gold_smelt: {
    msg: \`🚀 🪄 🔥 *GOLD VEIN STRIKE: SMELT YOUR VAULT BULLION!* 🪙 ⚡
━━━━━━━━━━━━━━━━━━━━━
Your cyber drills have extracted bullion from the central vault:

🪙 🪄 *Gold Stash Ready*: Smelt raw gold directly into withdrawable USD 💎
💵 🪄 *Fixed Exchange Rate*: 100,000 Gold = $1.00 USD 🔥
⚡ 🪄 Fast cashout settlements in TON, USD₮ & TRX 💸
🛡️ 🪄 Zero platform withdrawal fees ✨

━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to smelt your gold into real cash:*\`,
    btn: '🔥 🪄 Smelt Gold Into Cash ➔ 💰'
  },
  safecracker_hire: {
    msg: \`🚀 🪄 🥷 *EXPAND YOUR DRILL CREW: BLACK MARKET RESTOCKED!* 🛒 🔨
━━━━━━━━━━━━━━━━━━━━━
Hire elite safecrackers to drill gold from the cyber vault 24/7:

🥷 🪄 *Lockpick Rookie*: $0.50 (5,000 Gold/day • 10% daily yield) 🔥
🤖 🪄 *Cyber Specialist*: $1.00 (10,000 Gold/day • 10% daily yield) ⚡
⚡ 🪄 *Neural Hacker*: $2.50 (27,500 Gold/day • 11% daily yield) 💎
👑 🪄 *Master Infiltrator*: $5.00 (55,000 Gold/day • 11% daily yield) 🚀

━━━━━━━━━━━━━━━━━━━━━
👇 *Hire operatives to multiply your 24/7 income:*\`,
    btn: '🥷 🪄 Hire Drill Operatives ➔ 💎'
  },
  battery_power_drop: {
    msg: \`🚀 🪄 🔋 *GENERATOR POWER DROP: RECHARGE DRILLS NOW!* ⚡ 🔥
━━━━━━━━━━━━━━━━━━━━━
Don't let your drills stop — hackers only drill while power is live:

⚡ 🪄 *Auxiliary Battery Grid*: Keep generators humming 24/7 🔋
🛑 🪄 *No Power = No Gold*: Check your remaining battery runtime 🔥
🎁 🪄 *7-Day Drops*: Claim free daily energy packs every 24 hours! 💎

━━━━━━━━━━━━━━━━━━━━━
👇 *Check battery level & keep drills online:*\`,
    btn: '⚡ 🪄 Check Generator & Drill ➔ 🚀'
  },
  daily_power_streak: {
    msg: \`🚀 🪄 🎁 *DAILY GENERATOR DROP READY: CLAIM FREE BATTERY!* ⚡ 💎
━━━━━━━━━━━━━━━━━━━━━
Hey {name}, your 24-hour generator supply drop is ready to collect:

📅 🪄 *Daily Energy Drop*: Claim up to +12,000 kWh free power 🔥
🎁 🪄 *7-Day Streak Bonus*: Unlock free Drill Drone companion! 🚀
⚡ 🪄 Powers your crew to extract gold bars non-stop 💰

━━━━━━━━━━━━━━━━━━━━━
👇 *Claim today's power drop in 1-click:*\`,
    btn: '🎁 🪄 Claim 24H Power Drop ➔ ⚡'
  },
  withdraw_proof_alert: {
    msg: \`🚀 🪄 💸 *HEIST MINER CASHOUTS COMPLETE: ALL PROOFS POSTED!* 💎 ⚡
━━━━━━━━━━━━━━━━━━━━━
All pending operative withdrawals have been verified on-chain:

🚀 🪄 Withdraw in *TON*, *USD₮ (TON)*, or *TRX (TRON)* 💎
🔎 🪄 Live multi-chain transaction proofs in @HashBeePayouts 🔥
💰 🪄 Minimum withdrawal: *$1.00 USD* with zero fees! 💸

━━━━━━━━━━━━━━━━━━━━━
👇 *Open wallet & request cashout:*\`,
    btn: '💸 🪄 Withdraw To Wallet ➔ 💎'
  },
  syndicate_commissions: {
    msg: \`🚀 🪄 👥 *BUILD YOUR SYNDICATE: EARN 10% CUT FOR LIFE!* 💎 ⚡
━━━━━━━━━━━━━━━━━━━━━
Recruit friends into your heist squad and stack permanent passive cuts:

💰 🪄 *10% Cash Cut* on every safecracker operative they hire 💎
🔋 🪄 *10% Cash Cut* on every battery pack they purchase ⚡
🎁 🪄 *$0.02 Instant Cash Bounty* on their first recruit hire 🔥
👛 🪄 Directly claimable into your main cash balance! 💸

━━━━━━━━━━━━━━━━━━━━━
👇 *Copy invite link & grow your Syndicate:*\`,
    btn: '👥 🪄 Recruit Syndicate Crew ➔ 🚀'
  },
  fusion_reactor_pack: {
    msg: \`🚀 🪄 ⚡ *BEST VALUE: FUSION POWER REACTOR (+2M kWh)!* 🔋 💎
━━━━━━━━━━━━━━━━━━━━━
Never worry about empty generator batteries again:

🔋 🪄 *+2,000,000 kWh Fusion Power Pack* ⚡
⏳ 🪄 Keeps your drill crew running for over *133 Days non-stop!* 🔥
💰 🪄 Massive bulk discount: Only *$3.00 USD* 💎

━━━━━━━━━━━━━━━━━━━━━
👇 *Equip Fusion Reactor in the Black Market:*\`,
    btn: '⚡ 🪄 Get Fusion Reactor ($3.00) ➔ 🚀'
  },
  heist_leaderboard: {
    msg: \`🚀 🪄 🏆 *VAULT HEIST LEADERBOARD: BULLETS & BULLION!* 🏛️ 💎
━━━━━━━━━━━━━━━━━━━━━
Operatives worldwide are cracking the cyber vaults non-stop:

🥇 🪄 Over 100M+ Gold bullion smelted this week 🔥
💵 🪄 Thousands in verified on-chain payouts delivered 💸
🥷 🪄 Stack multiple safecrackers to maximize your daily extraction ⚡

━━━━━━━━━━━━━━━━━━━━━
👇 *Launch Heist Miner & claim your share:*\`,
    btn: '🔨 🪄 Enter The Vault Now ➔ 🚀'
  },
  custom: {
    msg: '',
    btn: '🪄 🔨 Play Heist Miner 🚀'
  }
};`;

const htmlFiles = [
  path.join(__dirname, '../miniapp/public/admin/index.html'),
  path.join(__dirname, '../backend/public/admin/index.html'),
  path.join(__dirname, '../backend/public/app/admin/index.html')
];

htmlFiles.forEach(file => {
  if (fs.existsSync(file)) {
    let content = fs.readFileSync(file, 'utf8');
    const startIdx = content.indexOf('const HYPE_TEMPLATES = {');
    const endIdx = content.indexOf('// Aliases for compatibility', startIdx);
    if (startIdx !== -1 && endIdx !== -1) {
      content = content.slice(0, startIdx) + htmlTemplatesJS + '\n\n' + content.slice(endIdx);
      fs.writeFileSync(file, content, 'utf8');
      console.log('✅ Updated HYPE_TEMPLATES in ' + file);
    }
  }
});

// 3. Update backend/internal/bot/bot.go
const botGoPath = path.join(__dirname, '../backend/internal/bot/bot.go');
if (fs.existsSync(botGoPath)) {
  let botContent = fs.readFileSync(botGoPath, 'utf8');

  // Update newStartTwoButtonKeyboard default button text
  botContent = botContent.replace(
    'Text: "💬 Support: @bonkcs99",',
    'Text: "💬 🪄 Support: @bonkcs99 💎",'
  );

  // Update SendWelcomeToNewUser
  botContent = botContent.replace(
    `	keyboard := newStartTwoButtonKeyboard("🔨 Launch Heist Miner", appURLWithRef, "💸 Official Payouts Channel ↗️", PayoutsChannelURL)

	cleanName := cleanMarkdownName(firstName)
	welcomeText := fmt.Sprintf(\`⚡ *HEIST MINER* 🔨💰
━━━━━━━━━━━━━━━━━━━━━
🎉 *Vault Access Granted, %s! Starter Gift Ready:*

💰 *+$0.50* Free Cashout Balance
🔋 *+50,000 kWh* Drill Battery Pack
🔨 *+1 Free* Cyber Drill Operative

⛏️ *Automated gold drilling is active 24/7.*
Smelt vault bullion into real cash & withdraw instantly to *TON, USD₮, or TRX*!\`, cleanName)`,
    `	keyboard := newStartTwoButtonKeyboard("🪄 🔨 Launch Heist Miner 🚀", appURLWithRef, "💸 Official Payouts Channel ↗️", PayoutsChannelURL)

	cleanName := cleanMarkdownName(firstName)
	welcomeText := fmt.Sprintf(\`🚀 🪄 🎉 *HEIST MINER* 🔨 💰 💎
━━━━━━━━━━━━━━━━━━━━━
🎉 🪄 *Vault Access Granted, %s! Starter Gift Ready:*

💰 🪄 *+$0.50* Free Cashout Balance 💎
🔋 ⚡ *+50,000 kWh* Drill Battery Pack 🔥
🔨 🪄 *+1 Free* Cyber Drill Operative 🚀

⛏️ *Automated gold drilling is active 24/7.*
Smelt vault bullion into real cash & withdraw instantly to *TON, USD₮, or TRX*!\`, cleanName)`
  );

  // Update handleSupport
  botContent = botContent.replace(
    `func (b *Bot) handleSupport(msg *tgbotapi.Message) {
	text := \`💬 *HEIST MINER — 24/7 VIP SUPPORT*
━━━━━━━━━━━━━━━━━━━━━
Need assistance with deposits, withdrawals, mining contracts, or account settings?

Our official support team is online 24/7 for 1-on-1 direct help.

👉 *Telegram Support:* [@bonkcs99](https://t.me/bonkcs99)
━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to message Support directly:*\`

	miniAppURL := b.getFreshMiniAppURL()
	keyboard := InlineKeyboardMarkupCustom{
		InlineKeyboard: [][]InlineKeyboardButtonWithWebApp{
			{
				{Text: "💬 Chat with Support: @bonkcs99 ➔", URL: SupportTelegramURL},
			},
			{
				{Text: "🔨 Launch Heist Miner", WebApp: &WebAppInfo{URL: miniAppURL}},
			},
		},
	}`,
    `func (b *Bot) handleSupport(msg *tgbotapi.Message) {
	text := \`💬 🪄 *HEIST MINER — 24/7 VIP SUPPORT* 🚀 💎
━━━━━━━━━━━━━━━━━━━━━
Need assistance with deposits, withdrawals, mining contracts, or account settings?

Our official support team is online 24/7 for 1-on-1 direct help.

👉 *Telegram Support:* [@bonkcs99](https://t.me/bonkcs99) 🪄 ⚡
━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to message Support directly:*\`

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
	}`
  );

  // Update handleHelp
  botContent = botContent.replace(
    `func (b *Bot) handleHelp(msg *tgbotapi.Message) {
	text := \`🔨 *HEIST MINER — OPERATIVE MANUAL*
━━━━━━━━━━━━━━━━━━━━━
*1. Safecrackers (Crew)*
Hire cyber drillers to extract gold bars from the vault 24/7. More crew = higher daily USD yield!

*2. Auxiliary Power Grid*
Drills need battery power to run. Claim free energy via the 7-day login streak or top up with bulk power packs.

*3. Bullion Smelting*
Tap 'Smelt Gold' in the vault to convert your raw gold ore into real withdrawable cash balance ($1.00 = 100k Gold).

*4. Syndicate Commissions*
Share your unique invite link. Earn a *10% lifetime cut* on every operative hire & battery purchase, plus an instant *$0.02 bonus* on their first recruit hire!

*5. Proofs & Withdrawals*
Cash out directly in TON, USD₮, or TRX from $1.00 USD with zero fees.

*6. 24/7 VIP Support*
Direct 1-on-1 assistance: message [@bonkcs99](https://t.me/bonkcs99) anytime.
━━━━━━━━━━━━━━━━━━━━━
👇 *Launch the app, contact support, or view payout proofs:*\``,
    `func (b *Bot) handleHelp(msg *tgbotapi.Message) {
	text := \`🚀 🪄 🔨 *HEIST MINER — OPERATIVE MANUAL* 💎 ⚡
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
👇 *Launch the app, contact support, or view payout proofs:*\``
  );

  // Update handleBalance
  botContent = botContent.replace(
    `text := fmt.Sprintf(\`🔨 *YOUR HEIST MINER TELEMETRY*
━━━━━━━━━━━━━━━━━━━━━
💰 Available Balance: *$%.4f USD*
⚡ Drill Hashrate: *%.1f GHS*
🔋 Active Operatives: *1+ Deployed*
🔥 Login Streak: *%d days*`,
    `text := fmt.Sprintf(\`🚀 🪄 🔨 *YOUR HEIST MINER TELEMETRY* 💎 ⚡
━━━━━━━━━━━━━━━━━━━━━
💰 🪄 Available Balance: *$%.4f USD* 💎
⚡ 🪄 Drill Hashrate: *%.1f GHS* 🔥
🔋 🪄 Active Operatives: *1+ Deployed* 🚀
🔥 🪄 Login Streak: *%d days* ⚡`
  );

  // Update SendDepositNotification
  botContent = botContent.replace(
    `text := fmt.Sprintf("🎉 *Deposit Received & Verified!*\n\n💎 Deposited: *+$%.2f USD₮*\n⚡ Auxiliary Power & Drill Speed Credited!* ⚡\n\nYour safecrackers are drilling at the upgraded rate 24/7! 🔨", amountGram, ghsPower)`,
    `text := fmt.Sprintf("🚀 🪄 🎉 *Deposit Received & Verified!* 💎 🔥\n\n💎 🪄 Deposited: *+$%.2f USD₮* 💰\n⚡ 🪄 Mining Power Added: *+%.2f GHS* 🔥\n\nYour safecrackers are drilling at maximum speed 24/7! 🔨 🚀", amountGram, ghsPower)`
  );

  // Update SendPlanActivationNotification
  botContent = botContent.replace(
    `text := fmt.Sprintf("🎉 *MINING CONTRACT ACTIVATED!* 💎\n\n🤖 *NFT Miner:* *%s*\n💰 *Paid:* *%.2f TON*\n📈 *Guaranteed Return:* *%.2f USD₮*\n⚡ *Mining Power Added:* *+%.0f GHS*\n⏱️ *Duration:* *24 Hours (Guaranteed Settlement)*\n\nYour miner is accumulating rewards 24/7! Open the app anytime to track your contract.",
		planName, costGram, returnGram, ghsPower)`,
    `text := fmt.Sprintf("🚀 🪄 🎉 *MINING CONTRACT ACTIVATED!* 💎 ⚡\n\n🤖 🪄 *NFT Miner:* *%s* 🔥\n💰 🪄 *Paid:* *%.2f TON* 💸\n📈 🪄 *Guaranteed Return:* *%.2f USD₮* 💎\n⚡ 🪄 *Power Added:* *+%.0f GHS* 🚀\n⏱️ 🪄 *Duration:* *24 Hours (Guaranteed Settlement)* ✨\n\nYour miner is extracting rewards 24/7! Open the app anytime to track your contract.",
		planName, costGram, returnGram, ghsPower)`
  );

  fs.writeFileSync(botGoPath, botContent, 'utf8');
  console.log('✅ Updated backend/internal/bot/bot.go with premium animated emoji styling');
}
