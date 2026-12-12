const fs = require('fs');
const path = require('path');

const goHandlerPath = path.join(__dirname, '../backend/internal/handlers/admin_handler.go');
if (fs.existsSync(goHandlerPath)) {
  let content = fs.readFileSync(goHandlerPath, 'utf8');

  const startIdx = content.indexOf('var RotatingBroadcastTemplates = []AutoBroadcastTemplate{');
  const endIdx = content.indexOf('\n}\n\n// GET /api/admin/auto-broadcast', startIdx);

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
  } else {
    console.log('Start:', startIdx, 'End:', endIdx);
  }
}
