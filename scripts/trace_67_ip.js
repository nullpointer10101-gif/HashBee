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
  // Trace 67.80.64.120 on 2026-12-07 between 07:45Z and 08:25Z
  let curEnd = '2026-12-07T08:25:00Z';
  const start = '2026-12-07T07:45:00Z';
  let hits = [];
  for (let p = 0; p < 10; p++) {
    const r = await fetchLogs(start, curEnd);
    const logs = r.data?.logs || [];
    for (const l of logs) {
      if ((l.message || '').includes('67.80.64.120')) hits.push(`${l.timestamp} ${l.message}`);
    }
    if (!r.data?.hasMore || !r.data?.nextEndTime) break;
    curEnd = r.data.nextEndTime;
  }
  console.log('=== 67.80.64.120 LOGS === count:', hits.length);
  for (const h of hits.sort()) console.log(h);

  const tx7 = await pool.query(`
    SELECT t.created_at, u.telegram_id, u.username, u.first_name, t.type, t.amount, t.description
    FROM transactions t JOIN users u ON u.id=t.user_id
    WHERE t.created_at BETWEEN '2026-12-07T07:45:00Z' AND '2026-12-07T08:25:00Z'
    ORDER BY t.created_at ASC
  `);
  console.log('\n=== DB TX 2026-12-07 07:45-08:25Z ===');
  for (const t of tx7.rows) {
    console.log(t.created_at.toISOString(), t.telegram_id, t.username || '', t.first_name || '', t.type, t.amount, t.description);
  }
  await pool.end();
})();
