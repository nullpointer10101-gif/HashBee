const { Pool } = require('pg');
const https = require('https');

const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false },
});

const RENDER_KEY = 'rnd_mNBPRoWdCxKYkZKBFWYUGtYOpufM';
function fetchRenderLogs(startTime, endTime) {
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
  const camps = await pool.query('SELECT * FROM campaigns');
  console.log('Campaigns:', camps.rows);
  const audits = await pool.query('SELECT * FROM audit_logs');
  console.log('Audit logs:', audits.rows);
  const paidCrew = await pool.query(`SELECT uc.*, u.telegram_id, u.username FROM user_crew uc JOIN users u ON u.id=uc.user_id WHERE uc.crew_type <> 'lockpick_rookie' ORDER BY uc.created_at DESC LIMIT 30`);
  console.log('Non-rookie crew:', paidCrew.rows);
  const allDep = await pool.query(`SELECT t.created_at, u.telegram_id, u.username, t.type, t.amount, t.currency, t.description FROM transactions t JOIN users u ON u.id=t.user_id WHERE t.created_at > '2026-11-25' AND t.type NOT IN ('gold_smelt', 'mission_reward', 'energy_purchase') ORDER BY t.created_at DESC LIMIT 30`);
  console.log('Recent non-smelt tx:', allDep.rows);

  const l = await fetchRenderLogs();
  console.log('Render logs status:', l.status, 'keys:', Object.keys(l.data || {}));
  const logs = l.data?.logs || [];
  console.log('Recent render logs count:', logs.length);
  for (const row of logs) {
    const m = row.message || '';
    if (m.includes('check-deposit') || m.includes('Deposit') || m.includes('wallet') || m.includes('withdraw')) {
      console.log(row.timestamp, m);
    }
  }
  await pool.end();
})();
