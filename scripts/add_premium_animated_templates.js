const fs = require('fs');
const path = require('path');

const goFile = path.join(__dirname, '../backend/internal/handlers/admin_handler.go');
const dashboardTsx = path.join(__dirname, '../admin/src/pages/Dashboard.tsx');
const htmlFiles = [
  path.join(__dirname, '../miniapp/public/admin/index.html'),
  path.join(__dirname, '../backend/public/admin/index.html'),
  path.join(__dirname, '../backend/public/app/admin/index.html')
];

// 1. Update backend/internal/handlers/admin_handler.go
if (fs.existsSync(goFile)) {
  let goContent = fs.readFileSync(goFile, 'utf8');
  if (!goContent.includes('daily_cash_passive_yield')) {
    const target = 'var RotatingBroadcastTemplates = []AutoBroadcastTemplate{\n';
    const newTemplatesGo = `var RotatingBroadcastTemplates = []AutoBroadcastTemplate{
	{
		Key: "daily_cash_passive_yield",
		Message: \`🔥 *DAILY PASSIVE CASHOUTS: START DRILLING TODAY!* ⚡💰
━━━━━━━━━━━━━━━━━━━━━
Hey {name}, your cyber mining rigs are ready to generate daily cash:

📈 *DAILY CASH YIELD*: Earn *10% – 15% Daily Returns* on active operatives!
💵 *MINIMUM CASHOUT*: Withdraw from just *$0.50 USD*!
⚡ *INSTANT PAYMENTS*: 100% verified settlements in *TON, USD₮ & TRX*
🛡️ *ZERO FEES*: Instant admin-verified blockchain payouts with 0% cut!
🎁 *FREE STARTER GIFT*: +$0.50 cash balance & battery pack waiting!

━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to activate drills & collect your daily cash:*\`,
		ButtonText: "💸 Start Earning Daily Cash ➔ 🚀",
		ButtonURL:  "https://miniapp-five-topaz.vercel.app",
	},
	{
		Key: "instant_payout_verified",
		Message: \`💎 *INSTANT PAYOUT SYSTEM LIVE: WITHDRAW TODAY!* ⚡💸
━━━━━━━━━━━━━━━━━━━━━
All operative withdrawal pipelines are processing at maximum speed:

💰 *LOWEST CASHOUT*: Request payout from just *$0.50 USD*!
⚡ *ADMIN VERIFIED*: Direct on-chain transfers delivered in minutes
🚀 *MULTI-CHAIN*: Withdraw instantly in *TON*, *USD₮ (TON)*, or *TRX*
🔥 *DAILY EXTRACTION*: Re-invest your smelted gold to multiply daily income!

━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to open your wallet & request cashout:*\`,
		ButtonText: "💎 Open Wallet & Cash Out ➔ ⚡",
		ButtonURL:  "https://miniapp-five-topaz.vercel.app",
	},
`;
    goContent = goContent.replace(target, newTemplatesGo);
    fs.writeFileSync(goFile, goContent, 'utf8');
    console.log('✅ Updated backend/internal/handlers/admin_handler.go');
  }
}

// 2. Update admin/src/pages/Dashboard.tsx
if (fs.existsSync(dashboardTsx)) {
  let tsxContent = fs.readFileSync(dashboardTsx, 'utf8');
  if (!tsxContent.includes('daily_cash_passive_yield')) {
    const target = '  const SPIN_TEMPLATES = [\n';
    const newTemplatesTsx = `  const SPIN_TEMPLATES = [
    {
      id: 'daily_cash_passive_yield',
      label: '⚡💎 Daily Cash Yield ➔ Invest & Earn Daily Cash (Min $0.50 Payout)',
      message: '🔥 *DAILY PASSIVE CASHOUTS: START DRILLING TODAY!* ⚡💰\\n━━━━━━━━━━━━━━━━━━━━━\\nHey {name}, your cyber mining rigs are ready to generate daily cash:\\n\\n📈 *DAILY CASH YIELD*: Earn *10% – 15% Daily Returns* on active operatives!\\n💵 *MINIMUM CASHOUT*: Withdraw from just *$0.50 USD*!\\n⚡ *INSTANT PAYMENTS*: 100% verified settlements in *TON, USD₮ & TRX*\\n🛡️ *ZERO FEES*: Instant admin-verified blockchain payouts with 0% cut!\\n🎁 *FREE STARTER GIFT*: +$0.50 cash balance & battery pack waiting!\\n\\n━━━━━━━━━━━━━━━━━━━━━\\n👇 *Tap below to activate drills & collect your daily cash:*',
      button: '💸 Start Earning Daily Cash ➔ 🚀',
    },
    {
      id: 'instant_payout_verified',
      label: '💸⚡ Fast Admin Cashouts ➔ Min $0.50 • Verified On-Chain',
      message: '💎 *INSTANT PAYOUT SYSTEM LIVE: WITHDRAW TODAY!* ⚡💸\\n━━━━━━━━━━━━━━━━━━━━━\\nAll operative withdrawal pipelines are processing at maximum speed:\\n\\n💰 *LOWEST CASHOUT*: Request payout from just *$0.50 USD*!\\n⚡ *ADMIN VERIFIED*: Direct on-chain transfers delivered in minutes\\n🚀 *MULTI-CHAIN*: Withdraw instantly in *TON*, *USD₮ (TON)*, or *TRX*\\n🔥 *DAILY EXTRACTION*: Re-invest your smelted gold to multiply daily income!\\n\\n━━━━━━━━━━━━━━━━━━━━━\\n👇 *Tap below to open your wallet & request cashout:*',
      button: '💎 Open Wallet & Cash Out ➔ ⚡',
    },
`;
    tsxContent = tsxContent.replace(target, newTemplatesTsx);
    fs.writeFileSync(dashboardTsx, tsxContent, 'utf8');
    console.log('✅ Updated admin/src/pages/Dashboard.tsx');
  }
}

// 3. Update HTML admin files
const newOptionTags = `              <option value="daily_cash_passive_yield" selected>⚡💎 Daily Cash Yield ➔ Invest & Earn Daily Cash (Min $0.50 Payout)</option>
              <option value="instant_payout_verified">💸⚡ Fast Admin Cashouts ➔ Min $0.50 • Verified On-Chain</option>
              <option value="vault_gold_smelt">🔥 Smelt Vault Gold ➔ Convert Bullion to Cash</option>`;

const newAutoOptionTags = `            <option value="daily_cash_passive_yield" selected>⚡💎 Daily Cash Yield ➔ Invest & Earn Daily Cash (Min $0.50 Payout)</option>
            <option value="instant_payout_verified">💸⚡ Fast Admin Cashouts ➔ Min $0.50 • Verified On-Chain</option>
            <option value="vault_gold_smelt">🔥 Smelt Vault Gold ➔ Convert Bullion to Cash</option>`;

const newTemplatesJS = `  daily_cash_passive_yield: {
    msg: \`🔥 *DAILY PASSIVE CASHOUTS: START DRILLING TODAY!* ⚡💰
━━━━━━━━━━━━━━━━━━━━━
Hey {name}, your cyber mining rigs are ready to generate daily cash:

📈 *DAILY CASH YIELD*: Earn *10% – 15% Daily Returns* on active operatives!
💵 *MINIMUM CASHOUT*: Withdraw from just *$0.50 USD*!
⚡ *INSTANT PAYMENTS*: 100% verified settlements in *TON, USD₮ & TRX*
🛡️ *ZERO FEES*: Instant admin-verified blockchain payouts with 0% cut!
🎁 *FREE STARTER GIFT*: +$0.50 cash balance & battery pack waiting!

━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to activate drills & collect your daily cash:*\`,
    btn: '💸 Start Earning Daily Cash ➔ 🚀'
  },
  instant_payout_verified: {
    msg: \`💎 *INSTANT PAYOUT SYSTEM LIVE: WITHDRAW TODAY!* ⚡💸
━━━━━━━━━━━━━━━━━━━━━
All operative withdrawal pipelines are processing at maximum speed:

💰 *LOWEST CASHOUT*: Request payout from just *$0.50 USD*!
⚡ *ADMIN VERIFIED*: Direct on-chain transfers delivered in minutes
🚀 *MULTI-CHAIN*: Withdraw instantly in *TON*, *USD₮ (TON)*, or *TRX*
🔥 *DAILY EXTRACTION*: Re-invest your smelted gold to multiply daily income!

━━━━━━━━━━━━━━━━━━━━━
👇 *Tap below to open your wallet & request cashout:*\`,
    btn: '💎 Open Wallet & Cash Out ➔ ⚡'
  },
  vault_gold_smelt: {`;

for (const htmlPath of htmlFiles) {
  if (!fs.existsSync(htmlPath)) continue;
  let html = fs.readFileSync(htmlPath, 'utf8');
  if (!html.includes('daily_cash_passive_yield')) {
    // Replace dropdown options in broadcastTemplate
    html = html.replace(
      /<option value="vault_gold_smelt" selected>🔥 Smelt Vault Gold ➔ Convert Bullion to Cash<\/option>/g,
      newOptionTags
    );

    // Replace dropdown options in autoBroadcastTemplateSelect
    html = html.replace(
      /<option value="vault_gold_smelt">🔥 Smelt Vault Gold ➔ Convert Bullion to Cash<\/option>/g,
      newAutoOptionTags
    );

    // Replace in HYPE_TEMPLATES object
    html = html.replace('  vault_gold_smelt: {', newTemplatesJS);

    // Set default loaded template
    html = html.replace(/applyTemplate\('vault_gold_smelt'\)/g, "applyTemplate('daily_cash_passive_yield')");
    html = html.replace(/sel\.value = 'vault_gold_smelt'/g, "sel.value = 'daily_cash_passive_yield'");

    fs.writeFileSync(htmlPath, html, 'utf8');
    console.log(`✅ Updated ${htmlPath}`);
  }
}

console.log('🎉 ALL BROADCAST TEMPLATES SUCCESSFULLY UPDATED!');
