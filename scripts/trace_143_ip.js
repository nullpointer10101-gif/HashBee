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
  // Check earlier logs on 2026-12-12 for IP 143.105.147.199 to see what other endpoints it hit (checkin, collect, missions, auth)
  const logsA = await fetchLogs('2026-12-12T01:10:00Z', '2026-12-12T01:25:00Z');
  console.log('=== 01:10 -> 01:25Z for 143.105.147.199 ===');
  for (const l of (logsA.data?.logs || [])) {
    if ((l.message || '').includes('143.105.147.199')) console.log(l.timestamp, l.message);
  }
  const logsB = await fetchLogs('2026-12-12T00:40:00Z', '2026-12-12T01:10:00Z');
  console.log('=== 00:40 -> 01:10Z for 143.105.147.199 ===');
  for (const l of (logsB.data?.logs || [])) {
    if ((l.message || '').includes('143.105.147.199')) console.log(l.timestamp, l.message);
  }
  const logsC = await fetchLogs('2026-12-12T01:45:00Z', '2026-12-12T02:15:00Z');
  console.log('=== 01:45 -> 02:15Z for 143.105.147.199 ===');
  for (const l of (logsC.data?.logs || [])) {
    if ((l.message || '').includes('143.105.147.199')) console.log(l.timestamp, l.message);
  }

  // Also check if any user in DB did anything around 01:18:45 (when 143.105.147.199 opened app/campaigns)
  // Note: 01:49:30 POST /api/auth by 143.105.147.199! Which user has updated_at or last_login or anything near 01:49:30?
  const authCheck = await pool.query(`
    SELECT telegram_id, username, first_name, updated_at, last_checkin_at, last_collect_at, created_at
    FROM users
    WHERE updated_at BETWEEN '2026-12-12T01:00:00Z' AND '2026-12-12T03:00:00Z'
       OR last_checkin_at BETWEEN '2026-12-12T01:00:00Z' AND '2026-12-12T03:00:00Z'
       OR last_collect_at BETWEEN '2026-12-12T01:00:00Z' AND '2026-12-12T03:00:00Z'
    ORDER BY updated_at ASC
  `);
  console.log('\n=== DB USERS IN 01:00-03:00Z ===', authCheck.rows);

  await pool.end();
})();
