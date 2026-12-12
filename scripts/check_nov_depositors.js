const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false },
});

const windows = [
  ['2026-11-15T22:45:00Z', '2026-11-15T23:05:00Z', '5.475 TRX 11-15T22:52Z'],
  ['2026-11-27T22:08:00Z', '2026-11-27T22:25:00Z', '2x1 USDT + 0.8929 TON 11-27T22:11-13Z'],
  ['2026-11-28T06:43:00Z', '2026-11-28T06:58:00Z', '2.5 USDT 11-28T06:46Z'],
];

(async () => {
  for (const [s, e, label] of windows) {
    const txs = await pool.query(`
      SELECT t.created_at, u.telegram_id, u.username, t.type, t.amount, t.description
      FROM transactions t JOIN users u ON u.id=t.user_id
      WHERE t.created_at BETWEEN $1 AND $2
      ORDER BY t.created_at ASC
    `, [s, e]);
    const usrs = await pool.query(`
      SELECT updated_at, telegram_id, username, first_name
      FROM users WHERE updated_at BETWEEN $1 AND $2 ORDER BY updated_at ASC
    `, [s, e]);
    console.log(`\n=== ${label} === users updated: ${usrs.rows.length}, tx: ${txs.rows.length}`);
    for (const u of usrs.rows) console.log('  U:', u.updated_at.toISOString(), u.telegram_id, u.username || '', u.first_name || '');
    for (const t of txs.rows) console.log('  T:', t.created_at.toISOString(), t.telegram_id, t.username || '', t.type, t.amount, t.description);
  }
  await pool.end();
})();
