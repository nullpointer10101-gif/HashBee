const https = require('https');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false },
});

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
  // Check narrow 12-min windows around EVERY uncredited on-chain tx!
  const windows = [
    ['2026-12-07T08:03:00Z', '2026-12-07T08:20:00Z', '1 TON 12-07T08:04:48Z'],
    ['2026-12-05T04:38:00Z', '2026-12-05T04:55:00Z', '9.41 USDT 12-05T04:39:45Z'],
    ['2026-12-04T07:59:00Z', '2026-12-04T08:15:00Z', '1.12 TON 12-04T08:00:06Z'],
    ['2026-12-03T10:18:00Z', '2026-12-03T10:35:00Z', '3.5714 TON 12-03T10:19:45Z'],
    ['2026-12-03T07:55:00Z', '2026-12-03T08:12:00Z', '1 TON 12-03T07:56:49Z'],
    ['2026-12-02T00:52:00Z', '2026-12-02T01:10:00Z', '1.0437 USDT 12-02T00:53:04Z'],
  ];

  for (const [s, e, label] of windows) {
    let curEnd = e;
    let totalLogs = 0;
    let matches = [];
    for (let page = 0; page < 4; page++) {
      const r = await fetchLogs(s, curEnd);
      const logs = r.data?.logs || [];
      totalLogs += logs.length;
      for (const l of logs) {
        const m = l.message || '';
        if (m.includes('check-deposit') || m.includes('DepositService') || m.includes('wallet')) {
          matches.push(`${l.timestamp} ${m}`);
        }
      }
      if (!r.data?.hasMore || !r.data?.nextEndTime) break;
      curEnd = r.data.nextEndTime;
    }
    console.log(`\n=== ${label} (scanned ${totalLogs} logs) === matches: ${matches.length}`);
    for (const m of matches) console.log(' ', m);
  }

  // Also check if ANY of the 8 TON sender addresses or 1 TRON sender match in other TON/TRON TXs or older logs, or check details of 8676637819
  const fxxx = await pool.query(`SELECT * FROM users WHERE telegram_id = 8676637819`);
  console.log('\n=== USER 8676637819 (Fxxx) ===', fxxx.rows[0]);
  await pool.end();
})();
