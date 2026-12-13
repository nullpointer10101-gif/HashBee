const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false },
});

(async () => {
  // Check exact tx & crew for 8676637819, 8468695903, 1091898758, and admin users
  const tx = await pool.query(`
    SELECT t.created_at, u.telegram_id, u.username, t.type, t.amount, t.currency, t.idempotency_key, t.description
    FROM transactions t JOIN users u ON u.id=t.user_id
    WHERE u.telegram_id IN (8676637819, 8468695903, 1091898758, 8823265955, 6446145632)
      AND t.created_at >= '2026-12-12'
    ORDER BY t.created_at DESC
  `);
  console.log('=== USER TXS SINCE DEC 12 ===');
  for (const r of tx.rows) console.log(r.created_at.toISOString(), r.telegram_id, r.type, r.amount, r.currency, r.idempotency_key, r.description);

  const crews = await pool.query(`
    SELECT u.telegram_id, uc.crew_type, uc.count, uc.cost_usd, uc.created_at, uc.updated_at
    FROM user_crew uc JOIN users u ON u.id=uc.user_id
    WHERE u.telegram_id IN (8676637819, 8468695903, 1091898758, 8823265955, 6446145632)
  `);
  console.log('\n=== CREW ===', crews.rows);

  const cmp = await pool.query(`SELECT * FROM campaigns ORDER BY created_at DESC LIMIT 10`);
  console.log('\n=== CAMPAIGNS ===', cmp.rows);

  const usrs = await pool.query(`
    SELECT telegram_id, username, wallet_balance, honey_balance, bp
    FROM users WHERE telegram_id IN (8676637819, 8468695903, 1091898758, 8823265955, 6446145632)
  `);
  console.log('\n=== BALANCES ===', usrs.rows);

  await pool.end();
})();
