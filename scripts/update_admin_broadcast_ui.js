const fs = require('fs');
const path = require('path');

const htmlFiles = [
  path.join(__dirname, '../miniapp/public/admin/index.html'),
  path.join(__dirname, '../backend/public/admin/index.html'),
  path.join(__dirname, '../backend/public/app/admin/index.html')
];

for (const file of htmlFiles) {
  if (!fs.existsSync(file)) continue;
  let content = fs.readFileSync(file, 'utf8');

  // 1. Update broadcastAudience dropdown + add audienceStatsSummary pill
  content = content.replace(
    /<div class="form-group">\s*<label class="form-label">Target Audience<\/label>\s*<select id="broadcastAudience"[^>]*>[\s\S]*?<\/select>(?:\s*<div id="audienceStatsSummary"[^>]*>[\s\S]*?<\/div>)?\s*<\/div>/,
    `<div class="form-group">
            <label class="form-label">Target Audience</label>
            <select id="broadcastAudience" class="form-input" onchange="toggleSpecificTgId(this.value)">
              <option value="all" selected>🌍 All Active Users — Latest + Past (Direct DMs + Future Auto-Send)</option>
              <option value="all_force">🔥 ALL Registered Users — Full Past + Latest + Retry Opted-Out</option>
              <option value="single">🎯 Test Single Telegram ID</option>
            </select>
            <div id="audienceStatsSummary" style="margin-top:6px; font-size:11px; color:#94a3b8; font-weight:600;">
              ⏳ Loading live recipient count (latest + past + future auto-delivery)...
            </div>
          </div>`
  );

  // 2. Update loadStats to populate audienceStatsSummary
  content = content.replace(
    /document\.getElementById\('statUsers'\)\.innerText = data\.total_users \|\| 0;/,
    `document.getElementById('statUsers').innerText = data.total_users || 0;
    const sumEl = document.getElementById('audienceStatsSummary');
    if (sumEl && data.total_users !== undefined) {
      const eligible = data.eligible_broadcast_users !== undefined ? data.eligible_broadcast_users : data.total_users;
      const optedOut = data.opted_out_users !== undefined ? data.opted_out_users : 0;
      sumEl.innerHTML = '📊 Reachable Active: <b style="color:#10b981;">' + eligible + '</b> • Blocked/Failed: <b style="color:#f59e0b;">' + optedOut + '</b> • Total DB: <b style="color:#fff;">' + data.total_users + '</b> <span style="color:#34d399;">(+ Future Joiners Auto-Receive)</span>';
    }`
  );

  // 3. Add syncBroadcastStatus() on initDashboard & switchTab('broadcast')
  content = content.replace(
    /loadAutoBroadcast\(\);\s*\n\s*if \(statsInterval\)/,
    `loadAutoBroadcast();\n  syncBroadcastStatus();\n\n  if (statsInterval)`
  );
  content = content.replace(
    /loadAutoBroadcast\(\);\s*\n\s*loadPayoutMirrorStatus\(\);/,
    `loadAutoBroadcast();\n    loadPayoutMirrorStatus();\n    syncBroadcastStatus();`
  );

  // 4. Add syncBroadcastStatus helper & improve sendBroadcast confirm + 409 handling
  if (!content.includes('async function syncBroadcastStatus()')) {
    content = content.replace(
      'function startBroadcastPolling() {',
      `async function syncBroadcastStatus() {
  try {
    API_URL = getApiUrl();
    const res = await fetch(API_URL + '/api/admin/broadcast/status', { headers: authHeaders() });
    if (!res.ok) return;
    const data = await res.json();
    if (data.is_running || (data.total && data.total > 0)) {
      const box = document.getElementById('broadcastProgressBox');
      if (box) box.style.display = 'block';
      document.getElementById('broadcastNumbers').innerText = (data.done || 0) + ' / ' + (data.total || 0);
      document.getElementById('broadcastSentCount').innerText = data.sent || 0;
      document.getElementById('broadcastFailedCount').innerText = data.failed || 0;
      document.getElementById('broadcastPercent').innerText = (data.percent || 0) + '%';
      document.getElementById('broadcastProgressBar').style.width = (data.percent || 0) + '%';
      if (data.is_running) {
        document.getElementById('broadcastStatusText').innerText = '⚡ Broadcasting in progress (' + (data.percent || 0) + '%)...';
        document.getElementById('broadcastStatusText').style.color = '#10b981';
        startBroadcastPolling();
      } else {
        document.getElementById('broadcastStatusText').innerText = '🎉 Broadcast Completed! (Sent: ' + (data.sent || 0) + ' / Total: ' + (data.total || 0) + ')';
        document.getElementById('broadcastStatusText').style.color = '#06b6d4';
      }
    }
  } catch (e) {}
}

function startBroadcastPolling() {`
    );
  }

  content = content.replace(
    /const confirmMsg = audience === 'all'\s*\?\s*'Are you sure you want to broadcast this message to ALL registered users\?'\s*:\s*'Send test broadcast to Telegram ID: ' \+ targetTgId \+ '\?';/,
    `const confirmMsg = audience === 'all'
    ? 'Send this broadcast to ALL active users (latest + past) AND auto-deliver to future users?'
    : (audience === 'all_force'
      ? 'Send to ALL registered users including previously opted-out/failed IDs (retries full DB & auto-restores reachable users)?'
      : 'Send test broadcast to Telegram ID: ' + targetTgId + '?');`
  );

  content = content.replace(
    /if \(!res\.ok\) throw new Error\(data\.error \|\| 'Broadcast failed'\);/,
    `if (res.status === 409) {
      showToast('⚡ Broadcast already running — attaching live progress...');
      startBroadcastPolling();
      return;
    }
    if (!res.ok) throw new Error(data.error || 'Broadcast failed');`
  );

  fs.writeFileSync(file, content, 'utf8');
  console.log('✅ Updated admin broadcast UI:', file);
}
