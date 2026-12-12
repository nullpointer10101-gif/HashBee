const { Pool } = require('pg');
const https = require('https');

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
  // 1. Check DB activity in exact window around 2026-12-12T01:10Z -> 01:55Z
  const u1 = await pool.query(`
    SELECT telegram_id, username, first_name, wallet_address, created_at, updated_at, honey_balance, wallet_balance
    FROM users
    WHERE (updated_at BETWEEN '2026-12-12T01:00:00Z' AND '2026-12-12T02:00:00Z')
       OR (created_at BETWEEN '2026-12-12T01:00:00Z' AND '2026-12-12T02:00:00Z')
    ORDER BY updated_at ASC
  `);
  console.log('=== DB USERS ACTIVE 2026-12-12 01:00-02:00Z ===');
  for (const r of u1.rows) console.log(r.updated_at.toISOString(), r.created_at.toISOString(), r.telegram_id, r.username || '', r.first_name || '', 'hb:', r.honey_balance, 'wb:', r.wallet_balance);

  const tx1 = await pool.query(`
    SELECT t.created_at, u.telegram_id, u.username, t.type, t.amount, t.currency, t.description
    FROM transactions t JOIN users u ON u.id=t.user_id
    WHERE t.created_at BETWEEN '2026-12-12T01:00:00Z' AND '2026-12-12T02:00:00Z'
    ORDER BY t.created_at ASC
  `);
  console.log('\n=== DB TX 2026-12-12 01:00-02:00Z ===');
  for (const r of tx1.rows) console.log(r.created_at.toISOString(), r.telegram_id, r.username || '', r.type, r.amount, r.currency, r.description);

  // 2. Check all Render logs in 01:10-01:55Z (including full non-GIN lines & all routes for 143.105.147.199)
  const logs1 = await fetchLogs('2026-12-12T01:10:00Z', '2026-12-12T01:55:00Z');
  console.log('\n=== RENDER LOGS FOR 143.105.147.199 OR NON-GIN 01:10-01:55Z ===');
  for (const l of (logs1.data?.logs || [])) {
    if ((l.message || '').includes('143.105.147.199') || !(l.message || '').includes('[GIN]')) {
      console.log(l.timestamp, l.message);
    }
  }

  // 3. Check all other uncredited deposit timestamps in Render logs & DB!
  const windows = [
    ['2026-12-07T08:00:00Z', '2026-12-07T08:40:00Z', '1 TON 12-07'],
    ['2026-12-05T04:30:00Z', '2026-12-05T05:15:00Z', '9.41 USDT 12-05'],
    ['2026-12-04T07:55:00Z', '2026-12-04T08:30:00Z', '1.12 TON 12-04'],
    ['2026-12-03T10:15:00Z', '2026-12-03T10:50:00Z', '3.5714 TON 12-03'],
    ['2026-12-03T07:50:00Z', '2026-12-03T08:25:00Z', '1 TON 12-03'],
    ['2026-12-02T00:45:00Z', '2026-12-02T01:25:00Z', '1.0437 USDT 12-02'],
  ];
  for (const [s, e, label] of windows) {
    const res = await fetchLogs(s, e);
    const cd = (res.data?.logs || []).filter(l => (l.message || '').includes('check-deposit') || (l.message || '').includes('wallet') || (l.message || '').includes('Deposit'));
    const uRes = await pool.query(`SELECT telegram_id, username, updated_at, wallet_address FROM users WHERE updated_at BETWEEN $1 AND $2 ORDER BY updated_at`, [s, e]);
    const tRes = await pool.query(`SELECT t.created_at, u.telegram_id, u.username, t.type, t.amount, t.description FROM transactions t JOIN users u ON u.id=t.user_id WHERE t.created_at BETWEEN $1 AND $2 ORDER BY t.created_at`, [s, e]);
    console.log(`\n=== ${label} (${s} -> ${e}) === check-deposit logs: ${cd.length}, db users active: ${uRes.rows.length}, db tx: ${tRes.rows.length}`);
    for (const l of cd) console.log('  LOG:', l.timestamp, l.message);
    for (const u of uRes.rows) console.log('  USER:', u.updated_at.toISOString(), u.telegram_id, u.username || '', u.wallet_address || '');
    for (const t of tRes.rows) console.log('  TX:', t.created_at.toISOString(), t.telegram_id, t.username || '', t.type, t.amount, t.description);
  }

  await pool.end();
})();
