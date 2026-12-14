const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const repoRoot = 'd:\\antigravity\\HashBee';
let html = execSync(`git -C "${repoRoot}" show f61baaf:miniapp/public/admin/index.html`, {
  maxBuffer: 10 * 1024 * 1024
}).toString('utf8').replace(/\r\n/g, '\n');

function mustReplaceOnce(source, target, replacement, label) {
  const normTarget = target.replace(/\r\n/g, '\n');
  const normRepl = replacement.replace(/\r\n/g, '\n');
  const idx = source.indexOf(normTarget);
  if (idx === -1) {
    throw new Error(`Missing target for ${label}`);
  }
  const second = source.indexOf(normTarget, idx + normTarget.length);
  if (second !== -1) {
    throw new Error(`Non-unique target for ${label} (appears multiple times)`);
  }
  return source.slice(0, idx) + normRepl + source.slice(idx + normTarget.length);
}

// 1. iOS viewport + Apple WebApp meta tags
html = mustReplaceOnce(
  html,
  '<meta name="viewport" content="width=device-width,initial-scale=1.0"/>',
  `<meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no,viewport-fit=cover"/>
<meta name="apple-mobile-web-app-capable" content="yes"/>
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"/>`,
  'viewport meta'
);

// 2. Responsive CSS including iOS safe areas, 16px input no-zoom, touch scroll tables/tabs, stacked grids
const oldCssStart = html.indexOf('<style>');
const oldCssEnd = html.indexOf('</style>', oldCssStart) + '</style>'.length;
if (oldCssStart === -1 || oldCssEnd <= oldCssStart) throw new Error('Style block not found');

const newStyleBlock = `<style>
  :root {
    --bg-primary: #0a0d0c;
    --bg-card: #121816;
    --bg-card-hover: #17211e;
    --border: #1e2d27;
    --accent-gold: #f59e0b;
    --accent-emerald: #10b981;
    --accent-cyan: #06b6d4;
    --accent-red: #ef4444;
    --text-main: #f3f4f6;
    --text-muted: #9ca3af;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Outfit', sans-serif; -webkit-tap-highlight-color: transparent; }
  html, body { max-width: 100%; overflow-x: hidden; -webkit-text-size-adjust: 100%; }
  body { background: var(--bg-primary); color: var(--text-main); min-height: 100vh; min-height: 100dvh; display: flex; flex-direction: column; }
  .font-mono { font-family: 'JetBrains Mono', monospace; }

  .container { max-width: 1400px; margin: 0 auto; padding: 24px; padding-bottom: max(24px, env(safe-area-inset-bottom)); width: 100%; }
  .card { background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; padding: 20px; min-width: 0; }

  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; align-items: start; }
  .grid-2-tight { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; }
  .action-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }

  header { background: #0e1412; border-bottom: 1px solid var(--border); padding: 14px 28px; padding-top: max(14px, env(safe-area-inset-top)); display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; position: sticky; top: 0; z-index: 50; }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 900; font-size: 20px; letter-spacing: 1px; flex-shrink: 0; }
  .brand-badge { background: linear-gradient(135deg, #f59e0b, #d97706); color: #000; padding: 4px 10px; border-radius: 8px; font-size: 11px; font-weight: 900; }

  .nav-tabs { display: flex; gap: 8px; margin-bottom: 24px; border-bottom: 1px solid var(--border); padding-bottom: 12px; flex-wrap: wrap; }
  .nav-tabs::-webkit-scrollbar { display: none; }
  .tab-btn { background: transparent; border: 1px solid transparent; color: var(--text-muted); padding: 10px 18px; border-radius: 12px; font-weight: 700; cursor: pointer; transition: all 0.2s; font-size: 14px; display: flex; align-items: center; gap: 8px; white-space: nowrap; flex-shrink: 0; }
  .tab-btn:hover { color: #fff; background: #16201c; }
  .tab-btn.active { color: #000; background: #f59e0b; border-color: #f59e0b; font-weight: 800; box-shadow: 0 0 20px rgba(245,158,11,0.3); }

  .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; margin-bottom: 24px; }
  .stat-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: 14px; padding: 16px; position: relative; overflow: hidden; min-width: 0; }
  .stat-title { font-size: 11px; font-weight: 800; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; }
  .stat-val { font-size: 24px; font-weight: 900; margin-top: 4px; color: #fff; overflow-wrap: anywhere; }
  .stat-accent { height: 3px; position: absolute; bottom: 0; left: 0; right: 0; }

  .table-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; max-width: 100%; margin-top: 16px; border-radius: 14px; border: 1px solid var(--border); background: #0c110f; }
  table { width: 100%; border-collapse: collapse; text-align: left; font-size: 13px; }
  th { background: #0e1513; padding: 14px 16px; color: var(--text-muted); font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid var(--border); white-space: nowrap; }
  td { padding: 14px 16px; border-bottom: 1px solid #141e1a; vertical-align: middle; }
  tr:hover td { background: var(--bg-card-hover); }

  .badge { display: inline-block; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; }
  .badge-active { background: rgba(16,185,129,0.15); color: #10b981; border: 1px solid rgba(16,185,129,0.3); }
  .badge-waiting { background: rgba(245,158,11,0.15); color: #f59e0b; border: 1px solid rgba(245,158,11,0.3); }
  .badge-completed { background: rgba(6,182,212,0.15); color: #06b6d4; border: 1px solid rgba(6,182,212,0.3); }
  .badge-cancelled { background: rgba(239,68,68,0.15); color: #ef4444; border: 1px solid rgba(239,68,68,0.3); }

  .btn { padding: 8px 14px; min-height: 38px; border-radius: 10px; font-weight: 800; font-size: 12px; cursor: pointer; border: none; transition: all 0.2s; display: inline-flex; align-items: center; justify-content: center; gap: 6px; text-transform: uppercase; text-decoration: none; touch-action: manipulation; }
  .btn-primary { background: #10b981; color: #000; }
  .btn-primary:hover { background: #059669; }
  .btn-gold { background: #f59e0b; color: #000; }
  .btn-gold:hover { background: #d97706; }
  .btn-danger { background: rgba(239,68,68,0.15); color: #ef4444; border: 1px solid rgba(239,68,68,0.3); }
  .btn-danger:hover { background: #ef4444; color: #fff; }
  .btn-secondary { background: #1a2521; color: #e5e7eb; border: 1px solid #283a33; }
  .btn-secondary:hover { background: #24352f; color: #fff; }
  .btn-telegram { background: #0088cc; color: #fff; }
  .btn-telegram:hover { background: #0077b5; }

  .form-group { margin-bottom: 16px; min-width: 0; }
  .form-label { display: block; font-size: 11px; font-weight: 800; color: var(--text-muted); margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px; }
  .form-input { width: 100%; background: #0c100f; border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; color: #fff; font-size: 13px; outline: none; transition: border-color 0.2s; max-width: 100%; }
  .form-input:focus { border-color: var(--accent-gold); box-shadow: 0 0 0 2px rgba(245,158,11,0.2); }

  .modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.82); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); display: none; align-items: center; justify-content: center; z-index: 1000; padding: 12px; }
  .modal-card { background: #111715; border: 1px solid var(--border); border-radius: 18px; max-width: 520px; width: 100%; padding: 24px; padding-bottom: max(24px, env(safe-area-inset-bottom)); box-shadow: 0 25px 50px -12px rgba(0,0,0,0.8); max-height: 90vh; max-height: 88dvh; overflow-y: auto; -webkit-overflow-scrolling: touch; }
  .modal-card-lg { max-width: 980px; }

  .sub-tabs { display: flex; gap: 6px; border-bottom: 1px solid var(--border); padding-bottom: 8px; margin-bottom: 16px; overflow-x: auto; -webkit-overflow-scrolling: touch; }
  .sub-tab-btn { background: transparent; border: 1px solid transparent; color: var(--text-muted); padding: 8px 14px; border-radius: 8px; font-weight: 700; font-size: 12px; cursor: pointer; transition: all 0.2s; white-space: nowrap; flex-shrink: 0; }
  .sub-tab-btn:hover { color: #fff; background: #16201c; }
  .sub-tab-btn.active { color: #f59e0b; background: rgba(245,158,11,0.15); border-color: rgba(245,158,11,0.3); }

  .filter-chips { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 12px; }
  .chip { background: #121a17; border: 1px solid var(--border); color: var(--text-muted); padding: 6px 12px; border-radius: 999px; font-size: 11px; font-weight: 700; cursor: pointer; transition: all 0.2s; }
  .chip:hover { color: #fff; border-color: #2b3f36; }
  .chip.active { background: #f59e0b; color: #000; border-color: #f59e0b; }

  .tg-preview-bubble { background: #212d27; border: 1px solid #2e423b; border-radius: 16px; padding: 16px; max-width: 400px; width: 100%; color: #fff; font-size: 13px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; box-shadow: 0 10px 25px rgba(0,0,0,0.4); }
  .tg-preview-btn { margin-top: 12px; background: #0088cc; color: #fff; border-radius: 10px; padding: 10px 14px; text-align: center; font-weight: 800; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; display: flex; align-items: center; justify-content: center; gap: 6px; border: 1px solid rgba(255,255,255,0.15); }

  #toast { position: fixed; top: max(20px, env(safe-area-inset-top)); right: 20px; padding: 14px 22px; border-radius: 12px; font-size: 14px; font-weight: 800; display: none; z-index: 99999; box-shadow: 0 10px 30px rgba(0,0,0,0.8); border: 1px solid rgba(255,255,255,0.2); }
  .toast-success { background: #10b981; color: #000; }
  .toast-error { background: #ef4444; color: #fff; }

  @media (max-width: 900px) {
    .grid-2 { grid-template-columns: 1fr !important; gap: 14px !important; }
    .grid-3 { grid-template-columns: 1fr !important; gap: 12px !important; }
  }
  @media (max-width: 768px) {
    header { padding: 12px 14px; padding-top: max(12px, env(safe-area-inset-top)); }
    .brand { font-size: 16px; gap: 8px; }
    .brand-badge { font-size: 9px; padding: 3px 7px; }
    #authControls { width: 100%; justify-content: space-between; gap: 6px !important; flex-wrap: wrap; }
    #adminEmail { display: none; }
    .container { padding: 14px 12px; padding-bottom: max(28px, env(safe-area-inset-bottom)); }
    .card { padding: 14px; border-radius: 14px; }
    .nav-tabs { flex-wrap: nowrap; overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: none; gap: 6px; padding-bottom: 10px; margin-bottom: 16px; }
    .tab-btn { padding: 9px 13px; font-size: 13px; min-height: 42px; }
    .grid-2-tight { grid-template-columns: 1fr !important; gap: 0 !important; }
    .form-input { font-size: 16px !important; min-height: 44px; -webkit-appearance: none; appearance: none; }
    .btn { min-height: 42px; font-size: 12px; }
    .action-row { width: 100%; }
    .action-row .btn, .action-row .filter-ctrl { flex: 1 1 auto; width: 100% !important; min-width: 0 !important; }
    #toast { left: 12px; right: 12px; top: max(12px, env(safe-area-inset-top)); text-align: center; }
    .modal-card { padding: 16px; border-radius: 16px; }
  }
  @media (max-width: 540px) {
    .stats-grid { grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 16px; }
    .stat-card { padding: 12px; }
    .stat-val { font-size: 18px; }
    .stat-title { font-size: 10px; }
  }
</style>`;

html = html.slice(0, oldCssStart) + newStyleBlock + html.slice(oldCssEnd);

// 3. Replace rigid grids unambiguously with full context
html = mustReplaceOnce(
  html,
  `<div style="display:flex; gap:8px; flex-wrap:wrap;">\r\n          <button onclick="openCreateCampaignModal()" class="btn btn-gold">➕ Create New Campaign</button>`,
  `<div class="action-row">\r\n          <button onclick="openCreateCampaignModal()" class="btn btn-gold">➕ Create New Campaign</button>`,
  'campaigns action-row'
);
html = mustReplaceOnce(
  html,
  `<select id="campStatusFilter" class="form-input" style="width:170px; padding:8px 12px; font-size:12px;" onchange="loadCampaigns()">`,
  `<select id="campStatusFilter" class="form-input filter-ctrl" style="width:170px; padding:8px 12px; font-size:12px;" onchange="loadCampaigns()">`,
  'campStatusFilter'
);
html = mustReplaceOnce(
  html,
  `<div style="display:grid; grid-template-columns: 1fr 1fr; gap:24px; align-items:start;">\r\n        <!-- Left: Composer -->`,
  `<div class="grid-2">\r\n        <!-- Left: Composer -->`,
  'broadcast grid-2'
);
html = mustReplaceOnce(
  html,
  `<div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">\r\n            <div class="form-group">\r\n              <label class="form-label">Button Text</label>\r\n              <input type="text" id="broadcastBtnText"`,
  `<div class="grid-2-tight">\r\n            <div class="form-group">\r\n              <label class="form-label">Button Text</label>\r\n              <input type="text" id="broadcastBtnText"`,
  'broadcast btn grid-2-tight'
);
html = mustReplaceOnce(
  html,
  `<div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:16px;">\r\n          <div class="form-group">\r\n            <label class="form-label" style="color:#fbbf24; font-weight:800;">⚙️ Auto-Pilot Switch</label>`,
  `<div class="grid-3">\r\n          <div class="form-group">\r\n            <label class="form-label" style="color:#fbbf24; font-weight:800;">⚙️ Auto-Pilot Switch</label>`,
  'autoBroadcast grid-3'
);
html = mustReplaceOnce(
  html,
  `<div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">\r\n            <div class="form-group">\r\n              <label class="form-label">Button Text</label>\r\n              <input type="text" id="autoBroadcastBtnText"`,
  `<div class="grid-2-tight">\r\n            <div class="form-group">\r\n              <label class="form-label">Button Text</label>\r\n              <input type="text" id="autoBroadcastBtnText"`,
  'autoBroadcast btn grid-2-tight'
);
html = mustReplaceOnce(
  html,
  `<div style="display:flex; gap:8px;">\r\n            <button type="button" onclick="testSendAutoBroadcast()"`,
  `<div class="action-row">\r\n            <button type="button" onclick="testSendAutoBroadcast()"`,
  'autoBroadcast action-row'
);
html = mustReplaceOnce(
  html,
  `<div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:16px;">\r\n          <div class="form-group">\r\n            <label class="form-label" style="color:#34d399; font-weight:800;">⚙️ Auto-Mirror Switch</label>`,
  `<div class="grid-3">\r\n          <div class="form-group">\r\n            <label class="form-label" style="color:#34d399; font-weight:800;">⚙️ Auto-Mirror Switch</label>`,
  'payoutMirror grid-3'
);
html = mustReplaceOnce(
  html,
  `<div style="display:flex; gap:8px;">\r\n            <button type="button" onclick="testPayoutMirror()"`,
  `<div class="action-row">\r\n            <button type="button" onclick="testPayoutMirror()"`,
  'payoutMirror action-row'
);
html = mustReplaceOnce(
  html,
  `<div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">\r\n          <button onclick="exportUsersCSV()"`,
  `<div class="action-row">\r\n          <button onclick="exportUsersCSV()"`,
  'users action-row'
);
html = mustReplaceOnce(
  html,
  `id="userSortFilter" class="form-input"`,
  `id="userSortFilter" class="form-input filter-ctrl"`,
  'userSortFilter'
);
html = mustReplaceOnce(
  html,
  `id="userStatusFilter" class="form-input"`,
  `id="userStatusFilter" class="form-input filter-ctrl"`,
  'userStatusFilter'
);
html = mustReplaceOnce(
  html,
  `id="userPageSize" class="form-input"`,
  `id="userPageSize" class="form-input filter-ctrl"`,
  'userPageSize'
);
html = mustReplaceOnce(
  html,
  `id="userSearch" class="form-input"`,
  `id="userSearch" class="form-input filter-ctrl"`,
  'userSearch'
);
html = mustReplaceOnce(
  html,
  `<div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border); padding-bottom:16px; margin-bottom:18px;">`,
  `<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; border-bottom:1px solid var(--border); padding-bottom:16px; margin-bottom:18px;">`,
  'userDetailModal header'
);
html = mustReplaceOnce(
  html,
  `<div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">\r\n        <div class="form-group">\r\n          <label class="form-label">Total Completions</label>`,
  `<div class="grid-2-tight">\r\n        <div class="form-group">\r\n          <label class="form-label">Total Completions</label>`,
  'createCampModal grid-2-tight'
);

// 4. Replace templates with Short Properly-Styled High-Dopamine set (7 upgraded + 3 new broadcasts)
const templateOptionsHtml = `<option value="god_free_withdraw_10d_ads" selected>🎉 💸 Free Lifetime Withdraw: 10-Day Ads Challenge</option>
              <option value="god_50_double_cash">👑 💥 VIP Tiers: $50 ➔ $25/Day (50% Daily)</option>
              <option value="god_money_printer">🤑 🔥 $20 Miner: $8/Day Daily Payouts</option>
              <option value="god_5_min_starter">💎 🚀 $5 Starter Miner: $1.75/Day + Zero Fees</option>
              <option value="god_live_withdraws">💸 🎉 Live Payouts: Instant TON • USDT • TRX</option>
              <option value="god_50_percent_jackpot">💥 ✨ 50% Daily Jackpot: $50 ➔ $25/Day</option>
              <option value="god_gift_plus_50pct">🎁 🥳 $0.50 Starter Gift + Up To 50% Daily</option>
              <option value="new_35_daily_ads_boost">🎯 ⚡️ NEW: 35 Daily Ads Unlocked (+10 More!)</option>
              <option value="new_tesla_tasky_relaunch">🤖 🌟 NEW BONUS: Tesla & TASKY Tasks Back!</option>
              <option value="new_10pct_syndicate_army">👥 💰 Earn 10% Commission Per Invite</option>
              <option value="custom">✍️ Custom Message</option>`;

html = html.replace(
  /<select id="broadcastTemplate"[\s\S]*?<\/select>/,
  `<select id="broadcastTemplate" class="form-input" onchange="applyTemplate(this.value)">\n              ${templateOptionsHtml}\n            </select>`
);
html = html.replace(
  /<select id="autoBroadcastTemplateSelect"[\s\S]*?<\/select>/,
  `<select id="autoBroadcastTemplateSelect" class="form-input" onchange="applyAutoTemplate(this.value)">\n            ${templateOptionsHtml}\n          </select>`
);

// Update rotation summary banner & default template initialization + preview formatter
html = mustReplaceOnce(
  html,
  '<div>The bot automatically rotates across your <b>6 short, high-converting Daily Cash Return announcements</b> ($20 ➔ $4/day, $30 ➔ $6/day, $50 ➔ $10/day) with Telegram Premium animated emojis &amp; dynamic names.</div>',
  '<div>The bot automatically rotates across your <b>10 short, properly styled high-converting broadcasts</b> ($5–$50 daily cash tiers, 35 Daily Ads &amp; Tesla/TASKY bonus tasks) with Telegram Premium animated emojis &amp; dynamic names.</div>',
  'autoBroadcastRotationInfo text'
);
html = html.replace(/applyTemplate\('invest_20_percent_daily'\)/g, "applyTemplate('god_free_withdraw_10d_ads')");
html = html.replace(/sel\.value = 'invest_20_percent_daily'/g, "sel.value = 'god_free_withdraw_10d_ads'");
html = mustReplaceOnce(
  html,
  `  const escaped = escapeHtml(rawMsg)
    .replace(/\\*([^*\\n]+)\\*/g, '<b>$1</b>')
    .replace(/\`([^\`\\n]+)\`/g, '<code>$1</code>')
    .replace(/\\n/g, '<br>');`,
  `  const previewSource = rawMsg.replace(/\\{name\\}|\\{first_name\\}/g, 'Alex');
  const escaped = escapeHtml(previewSource)
    .replace(/\\[([^\\]]+)\\]\\((https?:\\/\\/[^\\s)]+)\\)/g, '<span style="color:#38bdf8; text-decoration:underline;">$1</span>')
    .replace(/\\*([^*\\n]+)\\*/g, '<b>$1</b>')
    .replace(/\`([^\`\\n]+)\`/g, '<code style="background:rgba(0,0,0,0.35); padding:1px 5px; border-radius:4px;">$1</code>')
    .replace(/\\n/g, '<br>');`,
  'updatePreview formatter'
);

// Default autoBroadcastMsg textarea content
html = html.replace(
  /<textarea id="autoBroadcastMsg"[\s\S]*?<\/textarea>/,
  `<textarea id="autoBroadcastMsg" class="form-input font-mono" rows="6" style="resize:vertical;" placeholder="Message to automatically send...">🎉 *{name}, HUGE NEWS FOR MINERS!* 🔥
━━━━━━━━━━━━━━━━━
💸 *FREE LIFETIME WITHDRAWALS* 💎
▸ Complete *Daily Ads for 10 Days* ✅
▸ Now *35 Daily Ads* unlocked every 24h! 🚀
▸ Or activate any *$5+ Miner* for *Instant Cashouts* + *35%–50%/Day* 💰

👇 *Start your 10-day streak today:*</textarea>`
);

const newTemplatesObj = `const HYPE_TEMPLATES = {
  god_free_withdraw_10d_ads: {
    msg: \`🎉 *{name}, HUGE NEWS FOR MINERS!* 🔥
━━━━━━━━━━━━━━━━━
💸 *FREE LIFETIME WITHDRAWALS* 💎
▸ Complete *Daily Ads for 10 Days* ✅
▸ Now *35 Daily Ads* unlocked every 24h! 🚀
▸ Or activate any *$5+ Miner* for *Instant Cashouts* + *35%–50%/Day* 💰

👇 *Start your 10-day streak today:*\`,
    btn: 'Unlock Free Withdrawals ➔'
  },
  god_50_double_cash: {
    msg: \`👑 *{name}, DAILY CASH TIERS ARE LIVE!* 💥
━━━━━━━━━━━━━━━━━
🚀 *Invest $50* ➔ *$25.00/Day* (50%)
🔥 *Invest $30* ➔ *$13.50/Day* (45%)
⚡️ *Invest $20* ➔ *$8.00/Day* (40%)
💎 *Invest $5* ➔ *$1.75/Day* (35%)

👇 *Pick your miner & earn daily:*\`,
    btn: 'Claim $25/Day Now ➔'
  },
  god_money_printer: {
    msg: \`🤑 *TURN $20 INTO $8.00 EVERY DAY!* 🔥
━━━━━━━━━━━━━━━━━
▸ Earn *40% Daily* on autopilot ⚡️
▸ Double back in just *2.5 Days* 💵
▸ Paid in *TON • USD₮ • TRX* 💎

👇 *Activate your $20 miner now:*\`,
    btn: 'Make $8/Day Now ➔'
  },
  god_5_min_starter: {
    msg: \`💎 *{name}, START WITH JUST $5!* 🚀
━━━━━━━━━━━━━━━━━
🪙 *$5 Miner* ➔ *$1.75/Day* (35% ROI)
💸 Instant 24h withdrawals — *zero fees* 🔥
✅ Full withdrawal access unlocked instantly!

👇 *Test your first payout now:*\`,
    btn: 'Start With $5 ➔'
  },
  god_live_withdraws: {
    msg: \`💸 *LIVE PAYOUTS RUNNING NOW!* 🎉
━━━━━━━━━━━━━━━━━
🏆 Miners cashing out up to *$25.00/Day* 💰
⚡️ Instant *TON • USD₮ • TRX* transfers ✅
📈 Check live proofs inside the vault!

👇 *Open wallet & cash out today:*\`,
    btn: 'Open Wallet & Earn ➔'
  },
  god_50_percent_jackpot: {
    msg: \`💥 *50% DAILY RETURN IS LIVE!* ✨
━━━━━━━━━━━━━━━━━
👑 Drop *$50* ➔ Collect *$25.00/Day* 🤑
🏦 *100% Payback in 48 Hours* — pure profit after 🚀
⚡️ Limited VIP Overlord capacity active!

👇 *Lock your VIP Overlord slot:*\`,
    btn: 'Grab 50% Daily ➔'
  },
  god_gift_plus_50pct: {
    msg: \`🎁 *{name}, YOUR BONUS IS WAITING!* 🥳
━━━━━━━━━━━━━━━━━
🪙 *+$0.50 Starter Gift* ready inside ✨
💰 Earn *35%–50%/Day* on *$5 / $20 / $30 / $50* 🔥
💸 Instant auto-deposits & fast cashouts!

👇 *Claim before the vault resets:*\`,
    btn: 'Claim & Earn 50% ➔'
  },
  new_35_daily_ads_boost: {
    msg: \`🎯 *{name}, +10 MORE DAILY ADS LIVE!* ⚡️
━━━━━━━━━━━━━━━━━
🔋 Watch up to *35 Sponsored Ads/Day* 🚀
▸ Free *Gold + kWh + GH/s* every single ad 💰
▸ Counts directly toward *10-Day Free Withdraw*! ✅

👇 *Watch ads & stack free power:*\`,
    btn: 'Watch 35 Ads Now ➔'
  },
  new_tesla_tasky_relaunch: {
    msg: \`🤖 *{name}, BONUS TASKS ARE BACK!* 🌟
━━━━━━━━━━━━━━━━━
⚡️ *Tesla Mining* & *TASKY* unlocked for ALL users! 🎉
▸ Old + new miners can claim *+0.1 GHS* again 💰
▸ Pinned right at the top of *Tasks*! 🔥

👇 *Open Tasks & grab your free boost:*\`,
    btn: 'Claim Bonus Tasks ➔'
  },
  new_10pct_syndicate_army: {
    msg: \`👥 *{name}, BUILD YOUR MINING TEAM!* 💰
━━━━━━━━━━━━━━━━━
🚀 Earn *10% Commission* on crew purchases 💎
▸ Plus *+3.0 GHS* bonus per active friend ⚡️
▸ Invite once — stack passive payouts daily! 🔥

👇 *Share your invite link now:*\`,
    btn: 'Invite & Earn 10% ➔'
  },
  custom: {
    msg: '',
    btn: 'Claim $25/Day Now ➔'
  }
};`;

html = html.replace(/const HYPE_TEMPLATES = \{[\s\S]*?\n\};/, newTemplatesObj);
html = html.replace(/HYPE_TEMPLATES\.invest_20_percent_daily/g, 'HYPE_TEMPLATES.god_50_double_cash');
html = html.replace(/HYPE_TEMPLATES\.short_20_40_50_cash/g, 'HYPE_TEMPLATES.god_50_double_cash');

// 5. Sanity checks: duplicate IDs and valid JS inside <script>
const ids = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
const seen = new Set();
const dupes = [];
for (const id of ids) {
  if (seen.has(id)) dupes.push(id);
  seen.add(id);
}
if (dupes.length) throw new Error('Duplicate IDs found: ' + dupes.join(', '));

const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
if (!scriptMatch) throw new Error('Script tag not found');
new Function(scriptMatch[1]);

const targets = [
  path.join(repoRoot, 'miniapp', 'public', 'admin', 'index.html'),
  path.join(repoRoot, 'backend', 'public', 'admin', 'index.html'),
  path.join(repoRoot, 'backend', 'public', 'app', 'admin', 'index.html'),
];
for (const t of targets) {
  fs.writeFileSync(t, html, 'utf8');
}
console.log('Successfully rebuilt clean iOS-responsive admin/index.html across all 3 copies! Total IDs:', ids.length, 'Dupes: 0, JS syntax: OK');
