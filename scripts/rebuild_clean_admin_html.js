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

// 4. Replace templates with Trust + Invest $X -> Get $Y Daily + Short Dopamine set
const templateOptionsHtml = `<option value="trust_verified_20_40_50" selected>✅ 🚀 Verified Daily Payouts: Invest $20/$30/$50 ➔ 20%/Day</option>
              <option value="trust_vip_50_10_daily">👑 💎 VIP Proof Slot: Invest $50 ➔ Get $10.00 Daily</option>
              <option value="trust_start_5_to_50">✅ 💰 Test Payouts From $5 ➔ Scale Up to $10/Day</option>
              <option value="trust_instant_withdraw_dopamine">💸 🎉 Instant Cashouts Live: Invest $30 ➔ $6/Day • $50 ➔ $10/Day</option>
              <option value="trust_passive_20pct_short">⚡️ 🔥 Short Dopamine: 20% Daily On-Chain ROI Every 24H</option>
              <option value="trust_reinvest_compound">📈 🏆 Smart Earners: Turn $30 Into $6/Day ($180/mo Pace)</option>
              <option value="trust_audit_zero_fees">🏦 💯 Zero Fees Direct Wallet Payouts ($20 ➔ $4/Day)</option>
              <option value="promo_50_off_tasks">📣 🔥 50% OFF Promo Tasks + Daily Cash (0.50 GRAM)</option>
              <option value="custom">✍️ Custom Message</option>`;

html = html.replace(
  /<select id="broadcastTemplate"[\s\S]*?<\/select>/,
  `<select id="broadcastTemplate" class="form-input" onchange="applyTemplate(this.value)">\n              ${templateOptionsHtml}\n            </select>`
);
html = html.replace(
  /<select id="autoBroadcastTemplateSelect"[\s\S]*?<\/select>/,
  `<select id="autoBroadcastTemplateSelect" class="form-input" onchange="applyAutoTemplate(this.value)">\n            ${templateOptionsHtml}\n          </select>`
);

// Default autoBroadcastMsg textarea content
html = html.replace(
  /<textarea id="autoBroadcastMsg"[\s\S]*?<\/textarea>/,
  `<textarea id="autoBroadcastMsg" class="form-input font-mono" rows="6" style="resize:vertical;" placeholder="Message to automatically send...">✅ 🚀 *VERIFIED DAILY CASH PAYOUTS LIVE!* 💎

On-chain transparent returns paid every 24H:
💵 *Invest $20* ➔ *Get $4.00 Daily*
🔥 *Invest $30* ➔ *Get $6.00 Daily*
👑 *Invest $50* ➔ *Get $10.00 Daily*

💯 Instant TON / USD₮ / TRX cashouts • Zero fees
👇 *Start your verified daily income now:*</textarea>`
);

const newTemplatesObj = `const HYPE_TEMPLATES = {
  trust_verified_20_40_50: {
    msg: \`✅ 🚀 *VERIFIED DAILY CASH PAYOUTS LIVE!* 💎

On-chain transparent returns paid every 24H:
💵 *Invest $20* ➔ *Get $4.00 Daily*
🔥 *Invest $30* ➔ *Get $6.00 Daily*
👑 *Invest $50* ➔ *Get $10.00 Daily*

💯 Instant TON / USD₮ / TRX cashouts • Zero fees
👇 *Start your verified daily income now:*\`,
    btn: 'Start Daily Cash Now ➔'
  },
  trust_vip_50_10_daily: {
    msg: \`👑 💎 *{name}, $50 ➔ $10.00/DAY VIP SLOT!* 🔥

Highest-earning verified rig — trusted by top earners:
💰 *Invest $50 USD₮* ➔ *Get $10.00 Daily*
⚡️ *Zero Withdrawal Fees* • Direct Wallet Payouts
🏦 Transparent 24H automated vault settlement

👇 *Lock in $10.00/Day VIP returns:*\`,
    btn: 'Activate $10/Day VIP ➔'
  },
  trust_start_5_to_50: {
    msg: \`✅ 💰 *TEST INSTANT CASHOUTS FROM JUST $5!* ⚡️

Start small, verify fast payout, then scale big:
🪙 *Invest $5* ➔ *$0.60/Day Starter Rig*
💵 *Invest $20* ➔ *$4.00/Day Daily Cash*
🔥 *Invest $30* ➔ *$6.00/Day Daily Cash*

👇 *Try your first verified daily rig today:*\`,
    btn: 'Verify Payouts From $5 ➔'
  },
  trust_instant_withdraw_dopamine: {
    msg: \`💸 🎉 *INSTANT ON-CHAIN WITHDRAWALS LIVE!* 🔥

Real TON, USD₮ & TRX settlements processed 24/7:
🚀 *Invest $30* ➔ *Collect $6.00 Every Day*
👑 *Invest $50* ➔ *Collect $10.00 Every Day*
✅ *Withdraw profits daily* with zero hidden fees

👇 *Open Wallet & start daily cash flow:*\`,
    btn: 'Earn & Withdraw Daily ➔'
  },
  trust_passive_20pct_short: {
    msg: \`⚡️ 🔥 *20% DAILY CASH — PAID EVERY 24H!* 💎

Your crypto works 24/7 while payouts hit your wallet:
💵 *$20 Deposit* ➔ *$4.00/Day*
💎 *$30 Deposit* ➔ *$6.00/Day*
👑 *$50 Deposit* ➔ *$10.00/Day*

👇 *Claim your daily earning slot now:*\`,
    btn: 'Launch & Earn 20%/Day ➔'
  },
  trust_reinvest_compound: {
    msg: \`📈 🏆 *TURN $30 INTO $6.00 DAILY ($180/MO PACE)!* 🚀

Verified miners stacking daily profits 24/7:
🔥 *Invest $30* ➔ *$6.00/Day Passive Cash*
👑 *Invest $50* ➔ *$10.00/Day Passive Cash*
💯 Fast automated wallet payouts on demand

👇 *Open Market & activate your daily rig:*\`,
    btn: 'Open Market & Earn ➔'
  },
  trust_audit_zero_fees: {
    msg: \`🏦 💯 *DIRECT WALLET PAYOUTS • ZERO FEES!* 💎

No hidden locks on profits — withdraw anytime:
💵 *Invest $20* ➔ *Get $4.00 Every 24H*
🔥 *Invest $30* ➔ *Get $6.00 Every 24H*
👑 *Invest $50* ➔ *Get $10.00 Every 24H*

👇 *Start verified daily payouts today:*\`,
    btn: 'Start Earning Daily Cash ➔'
  },
  promo_50_off_tasks: {
    msg: \`📣 🔥 *50% OFF PROMOTER TASKS LIVE!* 🚀

Promote your channel, bot, or link for HALF price:
💎 *500 Operatives* ➔ *0.50 GRAM* (was 1.00)
⚡️ *1,000 Operatives* ➔ *0.75 GRAM* (was 1.50)
👑 *5,000 Operatives* ➔ *3.00 GRAM* (was 6.00)

👇 *Launch your 50% OFF campaign inside Tasks:*\`,
    btn: 'Launch 50% OFF Promo Task ➔'
  },
  custom: {
    msg: '',
    btn: 'Start Daily Cash Now ➔'
  }
};`;

html = html.replace(/const HYPE_TEMPLATES = \{[\s\S]*?\n\};/, newTemplatesObj);
html = html.replace(/HYPE_TEMPLATES\.invest_20_percent_daily/g, 'HYPE_TEMPLATES.trust_verified_20_40_50');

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
