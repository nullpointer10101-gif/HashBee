const https = require('https');
const RENDER_KEY = 'rnd_mNBPRoWdCxKYkZKBFWYUGtYOpufM';
function fetchLogs(startTime, endTime) {
  const qs = `resource=srv-dauha0ugekts73efbshg&limit=100` +
    (startTime ? `&startTime=${encodeURIComponent(startTime)}` : '') +
    (endTime ? `&endTime=${encodeURIComponent(endTime)}` : '');
  return new Promise((res, rej) => {
    https.get(`https://api.render.com/v1/logs?ownerId=tea-d6336tvgi27c739e0p90&${qs}`, {
      headers: { Authorization: `Bearer ${RENDER_KEY}`, Accept: 'application/json' }
    }, r => {
      let d = ''; r.on('data', c => d += c);
      r.on('end', () => {
        try { res({ status: r.statusCode, data: JSON.parse(d) }); }
        catch { res({ status: r.statusCode, raw: d.slice(0, 400) }); }
      });
    }).on('error', rej);
  });
}

(async () => {
  // Check logs around today's 1.3 TON deposit (2026-12-12T01:15:01Z) AND any recent check-deposit requests
  const windows = [
    ['2026-12-12T01:00:00Z', '2026-12-12T02:00:00Z'],
    ['2026-12-12T10:00:00Z', '2026-12-12T16:30:00Z'],
    ['2026-12-07T07:55:00Z', '2026-12-07T08:30:00Z'],
  ];
  for (const [s, e] of windows) {
    const res = await fetchLogs(s, e);
    console.log(`\n=== WINDOW ${s} -> ${e} === count:`, (res.data?.logs || []).length);
    for (const l of (res.data?.logs || [])) {
      const m = l.message || '';
      if (m.includes('check-deposit') || m.includes('Deposit') || m.includes('auth') || m.includes('withdraw') || m.includes('wallet') || m.includes('Crew') || m.includes('ERROR') || m.includes('500')) {
        console.log(l.timestamp, m.slice(0, 220));
      }
    }
  }
})();
