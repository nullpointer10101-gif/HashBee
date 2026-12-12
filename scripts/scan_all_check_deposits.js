const https = require('https');
const RENDER_KEY = 'rnd_mNBPRoWdCxKYkZKBFWYUGtYOpufM';

function getJson(url) {
  return new Promise((res) => {
    https.get(url, { headers: { 'User-Agent': 'HashBeeAudit/1.0' } }, r => {
      let d = ''; r.on('data', c => d += c);
      r.on('end', () => { try { res(JSON.parse(d)); } catch { res({}); } });
    }).on('error', () => res({}));
  });
}

function fetchLogs(startTime, endTime) {
  const qs = `resource=srv-dauha0ugekts73efbshg&limit=100&text=check-deposit` +
    (startTime ? `&startTime=${encodeURIComponent(startTime)}` : '') +
    (endTime ? `&endTime=${encodeURIComponent(endTime)}` : '');
  return new Promise((res) => {
    https.get(`https://api.render.com/v1/logs?ownerId=tea-d6336tvgi27c739e0p90&${qs}`, {
      headers: { Authorization: `Bearer ${RENDER_KEY}`, Accept: 'application/json' }
    }, r => {
      let d = ''; r.on('data', c => d += c);
      r.on('end', () => { try { res(JSON.parse(d)); } catch { res({}); } });
    }).on('error', () => res({}));
  });
}

(async () => {
  // 1. Search ALL check-deposit logs across Render log retention
  let curEnd = undefined;
  let allCD = [];
  for (let p = 0; p < 15; p++) {
    const r = await fetchLogs(undefined, curEnd);
    const logs = r.logs || [];
    for (const l of logs) allCD.push(`${l.timestamp} ${l.message}`);
    if (!r.hasMore || !r.nextEndTime || logs.length === 0) break;
    curEnd = r.nextEndTime;
  }
  console.log('=== ALL check-deposit LOGS IN RENDER RETENTION === count:', allCD.length);
  // Summarize by date + IP + method
  const byIp = {};
  for (const line of allCD) {
    const m = line.match(/^(\S+) .* \| ([\d.]+) \| (POST|OPTIONS)\s+"\/api\/check-deposit"/);
    if (m) {
      const k = `${m[1].slice(0, 16)} ${m[2]}`;
      byIp[k] = (byIp[k] || 0) + (m[3] === 'POST' ? 1 : 0);
    }
  }
  console.log('check-deposit bursts by minute+IP:', byIp);

  // 2. Identify whether sender wallets are Exchange Hot Wallets vs Personal Wallets (via TonAPI name/interfaces)
  const addrs = [
    '0:422ed218e151fe84a9fc33f8d9087a2aa45e8b0e5c7acc856caff9ab5eafc744',
    '0:3d7e2ba3374978df7ac378b0afbea188ec127fb5a189d6162694c1361ec53001',
    '0:449f302c17a30dbf9563e6ccc5fec152af307f7289df2635c76d8cee0fe57176',
    '0:51e02344d1209dacb332f1c2b5253b3a2f1473bda164be46cf480394dd9139ec',
    '0:83f34a403dd0cdbdc4fbbaded0db8b63982183d503c799a4a0285a24009f2250',
    '0:662e1e7913253251a57cb68a559db73232500aa76a2973f27920cd064073ba00',
    '0:688c8065cf15256847987244ea162f855c573d7925faa64ac86d44d7725dc319',
    '0:579e17ed82812c2c5231907ee2ba5599a94126c5f3068f16f178d913a885ae9d',
  ];
  console.log('\n=== TONAPI ACCOUNT NAMES FOR SENDERS ===');
  for (const a of addrs) {
    const info = await getJson(`https://tonapi.io/v2/accounts/${a}`);
    console.log(a.slice(0, 16), 'name:', info.name || '(personal)', 'is_wallet:', info.is_wallet, 'status:', info.status);
  }
})();
