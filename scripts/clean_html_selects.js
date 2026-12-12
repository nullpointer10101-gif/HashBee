const fs = require('fs');
const path = require('path');

const htmlFiles = [
  path.join(__dirname, '../miniapp/public/admin/index.html'),
  path.join(__dirname, '../backend/public/admin/index.html'),
  path.join(__dirname, '../backend/public/app/admin/index.html')
];

const cleanBroadcastSelect = `<select id="broadcastTemplate" class="form-input" onchange="applyTemplate(this.value)">
              <option value="daily_cash_passive_yield" selected>⚡💎 Daily Cash Yield ➔ Invest & Earn Daily Cash (Min $0.50 Payout)</option>
              <option value="instant_payout_verified">💸⚡ Fast Admin Cashouts ➔ Min $0.50 • Verified On-Chain</option>
              <option value="vault_gold_smelt">🔥 Smelt Vault Gold ➔ Convert Bullion to Cash</option>
              <option value="safecracker_hire">🥷 Expand Crew ➔ Hire Drill Rookies & Cyber Bosses</option>
              <option value="battery_power_drop">🔋 Generator Power Drop ➔ Recharge Drills 24/7</option>
              <option value="daily_power_streak">🎁 24H Power Drop Ready ➔ Claim Up to 12K kWh ({name})</option>
              <option value="withdraw_proof_alert">💎 All Payouts Verified ➔ Multi-Chain On-Chain Proofs</option>
              <option value="syndicate_commissions">👥 Syndicate Recruit Rush ➔ 10% Cut Forever</option>
              <option value="fusion_reactor_pack">⚡ Fusion Power Reactor ➔ +2M kWh Pack ($3.00)</option>
              <option value="heist_leaderboard">🏆 Vault Cracked ➔ Top Operatives & Cashouts</option>
              <option value="custom">✍️ Custom Message</option>
            </select>`;

const cleanAutoSelect = `<select id="autoBroadcastTemplateSelect" class="form-input" onchange="applyAutoTemplate(this.value)">
            <option value="daily_cash_passive_yield" selected>⚡💎 Daily Cash Yield ➔ Invest & Earn Daily Cash (Min $0.50 Payout)</option>
            <option value="instant_payout_verified">💸⚡ Fast Admin Cashouts ➔ Min $0.50 • Verified On-Chain</option>
            <option value="vault_gold_smelt">🔥 Smelt Vault Gold ➔ Convert Bullion to Cash</option>
            <option value="safecracker_hire">🥷 Expand Crew ➔ Hire Drill Rookies & Cyber Bosses</option>
            <option value="battery_power_drop">🔋 Generator Power Drop ➔ Recharge Drills 24/7</option>
            <option value="daily_power_streak">🎁 24H Power Drop Ready ➔ Claim Up to 12K kWh ({name})</option>
            <option value="withdraw_proof_alert">💎 All Payouts Verified ➔ Multi-Chain On-Chain Proofs</option>
            <option value="syndicate_commissions">👥 Syndicate Recruit Rush ➔ 10% Cut Forever</option>
            <option value="fusion_reactor_pack">⚡ Fusion Power Reactor ➔ +2M kWh Pack ($3.00)</option>
            <option value="heist_leaderboard">🏆 Vault Cracked ➔ Top Operatives & Cashouts</option>
            <option value="custom">✍️ Custom Message</option>
          </select>`;

for (const f of htmlFiles) {
  if (!fs.existsSync(f)) continue;
  let html = fs.readFileSync(f, 'utf8');
  
  // Replace the entire <select id="broadcastTemplate">...</select> block
  html = html.replace(/<select id="broadcastTemplate"[\s\S]*?<\/select>/, cleanBroadcastSelect);

  // Replace the entire <select id="autoBroadcastTemplateSelect">...</select> block
  html = html.replace(/<select id="autoBroadcastTemplateSelect"[\s\S]*?<\/select>/, cleanAutoSelect);

  fs.writeFileSync(f, html, 'utf8');
  console.log(`Cleaned selects in ${f}`);
}
