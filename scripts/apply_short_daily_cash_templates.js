const fs = require('fs');
const path = require('path');

const SHORT_TEMPLATES = [
  {
    key: 'invest_20_percent_daily',
    label: '🚀 💰 Invest & Earn 20%/Day Cash ($20/$30/$50 Tiers)',
    msg: `🚀 🔥 *DEPOSIT & EARN UP TO 20% DAILY CASH!* 💎

Hey {name}, put your capital to work 24/7:
💵 *$20 Deposit* ➔ *$4.00 Daily Cash*
🔥 *$30 Deposit* ➔ *$6.00 Daily Cash*
👑 *$50 Deposit* ➔ *$10.00 Daily Cash*

⚡️ Automated daily payouts in *TON, USD₮ & TRX*!
👇 *Tap below & start earning daily cash:*`,
    btn: 'Start Earning Daily Cash ➔'
  },
  {
    key: 'vip_50_get_10_daily',
    label: '👑 💵 VIP Plan: Invest $50 ➔ Get $10.00/Day Cash',
    msg: `👑 🚀 *VIP CASH ENGINE: $50 ➔ $10.00/DAY!* 💰

Lock in our highest daily cash return tier:
💎 *Invest $50 USD₮* ➔ *Collect $10.00 Every 24H*
📈 *20% Daily ROI* running on autopilot
💸 Withdraw profits fast in *TON, USD₮ & TRX*

👇 *Activate your $10/Day VIP rig now:*`,
    btn: 'Activate $10/Day VIP Plan ➔'
  },
  {
    key: 'starter_20_get_4_daily',
    label: '⚡️ 💸 Smart Cash Plan: Deposit $20 ➔ Get $4.00/Day',
    msg: `⚡️ 🔥 *TURN $20 INTO $4.00 DAILY CASH!* 💸

Simple, fast automated daily cash returns:
💰 *Deposit $20* ➔ *$4.00/Day Passive Cash*
🎯 *Deposit $30* ➔ *$6.00/Day Passive Cash*
✅ Instant top-ups & fast on-chain cashouts

👇 *Open Market & claim daily cash today:*`,
    btn: 'Open Market & Earn 20%/Day ➔'
  },
  {
    key: 'daily_cash_payout_live',
    label: '💸 ⚡️ Daily Cash Payouts Live ➔ Withdraw Anytime',
    msg: `💸 ⚡️ *DAILY CASH PAYOUTS DISPATCHED!* 🎉

Operatives are withdrawing real profits every 24 hours:
💎 *Up to 20% Daily Return* on active plans
💵 Instant withdrawals in *TON, USD₮ & TRX*
🔥 Re-invest or cash out anytime — zero fees!

👇 *Check balance & multiply your daily cash:*`,
    btn: 'Withdraw or Re-Invest Cash ➔'
  },
  {
    key: 'compound_cash_multiplier',
    label: '📈 🔥 Compound Profits ➔ Stack $10+/Day Cash',
    msg: `📈 🚀 *COMPOUND YOUR BALANCE FOR BIGGER DAILY CASH!* 💎

Smart earners stack plans to unlock 20%/day payouts:
🪙 Start from *$5, $20, $30 or $50 USD₮*
⚡️ Earn *$0.60 to $10.00+ EVERY DAY*
🏆 Fast automated wallet settlements 24/7

👇 *Upgrade your daily cash tier now:*`,
    btn: 'Upgrade Daily Cash Tier ➔'
  },
  {
    key: 'flash_daily_return_alert',
    label: '🥳 🎁 Free Starter Bonus + 20% Daily Cash Return',
    msg: `🥳 🚀 *{name}, YOUR DAILY CASH SLOT IS LIVE!* 💰

Deposit today & get paid every single day:
🎁 *+$0.50 Free Starter Cash* ready inside
💵 *20% Daily Cash Return* on $20 / $30 / $50 tiers
⚡️ Direct payouts to *TON, USD₮ & TRX* wallets

👇 *Launch app & activate daily income:*`,
    btn: 'Claim Bonus & Earn Daily Cash ➔'
  }
];

// 1. Update HTML admin files
const htmlFiles = [
  path.join(__dirname, '../miniapp/public/admin/index.html'),
  path.join(__dirname, '../backend/public/admin/index.html'),
  path.join(__dirname, '../backend/public/app/admin/index.html')
];

const selectOptionsHtml = SHORT_TEMPLATES.map((t, i) =>
  `              <option value="${t.key}"${i === 0 ? ' selected' : ''}>${t.label}</option>`
).join('\n') + `\n              <option value="custom">✍️ Custom Message</option>`;

const autoSelectOptionsHtml = SHORT_TEMPLATES.map((t, i) =>
  `            <option value="${t.key}"${i === 0 ? ' selected' : ''}>${t.label}</option>`
).join('\n') + `\n            <option value="custom">✍️ Custom Message</option>`;

const hypeTemplatesJs = `const HYPE_TEMPLATES = {\n` +
  SHORT_TEMPLATES.map(t => `  ${t.key}: {\n    msg: \`${t.msg}\`,\n    btn: '${t.btn}'\n  }`).join(',\n') +
  `,\n  custom: {\n    msg: '',\n    btn: 'Start Earning Daily Cash ➔'\n  }\n};`;

for (const file of htmlFiles) {
  if (!fs.existsSync(file)) continue;
  let content = fs.readFileSync(file, 'utf8');

  // Replace #broadcastTemplate select options
  content = content.replace(
    /<select id="broadcastTemplate"[^>]*>[\s\S]*?<\/select>/,
    `<select id="broadcastTemplate" class="form-input" onchange="applyTemplate(this.value)">\n${selectOptionsHtml}\n            </select>`
  );

  // Replace #autoBroadcastTemplateSelect select options
  content = content.replace(
    /<select id="autoBroadcastTemplateSelect"[^>]*>[\s\S]*?<\/select>/,
    `<select id="autoBroadcastTemplateSelect" class="form-input" onchange="applyAutoTemplate(this.value)">\n${autoSelectOptionsHtml}\n          </select>`
  );

  // Replace stale autoBroadcastMsg placeholder/value & default button
  content = content.replace(
    /<textarea id="autoBroadcastMsg"[^>]*>[\s\S]*?<\/textarea>/,
    `<textarea id="autoBroadcastMsg" class="form-input font-mono" rows="6" style="resize:vertical;" placeholder="Message to automatically send...">${SHORT_TEMPLATES[0].msg}</textarea>`
  );
  content = content.replace(
    /id="autoBroadcastBtnText" class="form-input" value="[^"]*"/,
    `id="autoBroadcastBtnText" class="form-input" value="${SHORT_TEMPLATES[0].btn}"`
  );
  content = content.replace(
    /id="broadcastBtnText" class="form-input" value="[^"]*"/,
    `id="broadcastBtnText" class="form-input" value="${SHORT_TEMPLATES[0].btn}"`
  );

  // Update preview box & pro tips
  content = content.replace(
    /<span>🐝<\/span> <span id="previewBtnLabel">Open HashBee App<\/span>/,
    `<span>💰</span> <span id="previewBtnLabel">${SHORT_TEMPLATES[0].btn}</span>`
  );
  content = content.replace(
    /<div>• Use <b>\*bold\*<\/b> for headlines and emojis to boost open rates\.<\/div>/,
    `<div>• Use <b>*bold*</b> for headlines — emojis (🚀🔥💎💰💸⚡️🎉👑🎁📈) auto-upgrade to <b>Telegram Premium Animated Emojis</b> &amp; button icons!</div>`
  );

  // Update smart rotation info banner text
  content = content.replace(
    /<div>Every hour, the bot automatically selects a <b>different, fresh high-converting message<\/b>[\s\S]*?<\/div>/,
    `<div>The bot automatically rotates across your <b>6 short, high-converting Daily Cash Return announcements</b> ($20 ➔ $4/day, $30 ➔ $6/day, $50 ➔ $10/day) with Telegram Premium animated emojis &amp; dynamic names.</div>`
  );

  // Replace HYPE_TEMPLATES + remove old aliases block cleanly
  const startTpl = content.indexOf('const HYPE_TEMPLATES = {');
  const endTpl = content.indexOf('function showToast(', startTpl);
  if (startTpl !== -1 && endTpl !== -1) {
    content = content.slice(0, startTpl) + hypeTemplatesJs + '\n\n' + content.slice(endTpl);
  }

  // Replace initial template keys & fallbacks
  content = content.replace(/daily_cash_passive_yield/g, 'invest_20_percent_daily');
  content = content.replace(/HYPE_TEMPLATES\.crate_mega_jackpot/g, 'HYPE_TEMPLATES.invest_20_percent_daily');
  content = content.replace(/'📦 Unlock Mystery Crates 🎁'/g, `'${SHORT_TEMPLATES[0].btn}'`);
  content = content.replace(/'🔨 Play Heist Miner'/g, `'${SHORT_TEMPLATES[0].btn}'`);

  // Enhance updatePreview to render bold markdown nicely
  content = content.replace(
    /function updatePreview\(\) \{[\s\S]*?\n\}/,
    `function updatePreview() {
  const rawMsg = document.getElementById('broadcastMsg').value || 'Type your message...';
  const btn = document.getElementById('broadcastBtnText').value || 'Start Earning Daily Cash ➔';
  const escaped = escapeHtml(rawMsg)
    .replace(/\\*([^*\\n]+)\\*/g, '<b>$1</b>')
    .replace(/\`([^\`\\n]+)\`/g, '<code>$1</code>')
    .replace(/\\n/g, '<br>');
  document.getElementById('previewText').innerHTML = escaped + '<div style="margin-top:8px; font-size:10px; color:#34d399; font-weight:700;">✨ Auto-sends with TG Premium Animated Emojis + Button Icon</div>';
  document.getElementById('previewBtnLabel').innerText = btn;
}`
  );

  fs.writeFileSync(file, content, 'utf8');
  console.log('✅ Updated HTML admin:', file);
}

// 2. Update backend/internal/handlers/admin_handler.go
const goHandlerPath = path.join(__dirname, '../backend/internal/handlers/admin_handler.go');
if (fs.existsSync(goHandlerPath)) {
  let goContent = fs.readFileSync(goHandlerPath, 'utf8');
  const startIdx = goContent.indexOf('var RotatingBroadcastTemplates = []AutoBroadcastTemplate{');
  const endIdx = goContent.indexOf('\n}\n\n// GET /api/admin/auto-broadcast', startIdx);

  if (startIdx !== -1 && endIdx !== -1) {
    const goTemplates = `var RotatingBroadcastTemplates = []AutoBroadcastTemplate{\n` +
      SHORT_TEMPLATES.map(t => `\t{
\t\tKey: "${t.key}",
\t\tMessage: \`${t.msg}\`,
\t\tButtonText: "${t.btn}",
\t\tButtonURL:  "https://miniapp-five-topaz.vercel.app",
\t}`).join(',\n') + `,`;

    goContent = goContent.slice(0, startIdx) + goTemplates + goContent.slice(endIdx);
  }

  // Also ensure StartAutoBroadcastWorker query filters opted_out_notifications
  goContent = goContent.replace(
    'SELECT DISTINCT telegram_id, COALESCE(first_name, username, \'\') FROM users WHERE telegram_id > 0 AND (status IS NULL OR status != \'banned\')',
    'SELECT DISTINCT telegram_id, COALESCE(first_name, username, \'\') FROM users WHERE telegram_id > 0 AND (status IS NULL OR status != \'banned\') AND COALESCE(opted_out_notifications, false) = false'
  );

  fs.writeFileSync(goHandlerPath, goContent, 'utf8');
  console.log('✅ Updated admin_handler.go');
}

// 3. Update admin/src/pages/Dashboard.tsx if present
const dashboardTsx = path.join(__dirname, '../admin/src/pages/Dashboard.tsx');
if (fs.existsSync(dashboardTsx)) {
  let tsx = fs.readFileSync(dashboardTsx, 'utf8');
  const startIdx = tsx.indexOf('  const SPIN_TEMPLATES = [');
  const endIdx = tsx.indexOf('  const [selectedTemplate', startIdx);
  if (startIdx !== -1 && endIdx !== -1) {
    const tsxTemplates = `  const SPIN_TEMPLATES = [\n` +
      SHORT_TEMPLATES.map(t => `    {
      id: '${t.key}',
      label: ${JSON.stringify(t.label)},
      message: ${JSON.stringify(t.msg)},
      button: ${JSON.stringify(t.btn)},
    }`).join(',\n') + `\n  ]\n`;
    tsx = tsx.slice(0, startIdx) + tsxTemplates + tsx.slice(endIdx);
    fs.writeFileSync(dashboardTsx, tsx, 'utf8');
    console.log('✅ Updated admin/src/pages/Dashboard.tsx');
  }
}
