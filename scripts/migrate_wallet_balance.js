const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS wallet_balance DOUBLE PRECISION NOT NULL DEFAULT 0;`);
  console.log('Added wallet_balance column to users table.');

  const res = await pool.query(`
    SELECT u.id, u.telegram_id, u.username, u.honey_balance, u.wallet_balance,
      COALESCE((SELECT SUM(amount) FROM transactions t WHERE t.user_id = u.id AND t.type IN ('deposit', 'deposit_balance')), 0) as total_deposited,
      COALESCE((SELECT SUM(amount) FROM transactions t WHERE t.user_id = u.id AND t.type IN ('plan_purchase', 'crew_purchase')), 0) as total_spent
    FROM users u
    WHERE EXISTS (
      SELECT 1 FROM transactions t WHERE t.user_id = u.id AND t.type IN ('deposit', 'deposit_balance')
    )
  `);
  console.log('Depositors found:', res.rows);

  for (const row of res.rows) {
    const dep = Number(row.total_deposited || 0);
    const spent = Number(row.total_spent || 0);
    const unspent = Math.max(0, Math.min(dep, Number(row.honey_balance || 0), dep - spent));
    if (Number(row.wallet_balance || 0) === 0 && unspent > 0) {
      await pool.query(`UPDATE users SET wallet_balance = $1 WHERE id = $2`, [unspent, row.id]);
      console.log(`Backfilled wallet_balance=${unspent} for telegram_id=${row.telegram_id}`);
    }
  }

  const check = await pool.query(`
    SELECT telegram_id, username, honey_balance, wallet_balance
    FROM users WHERE wallet_balance > 0
  `);
  console.log('Users with wallet_balance > 0:', check.rows);
  await pool.end();
}
run().catch(console.error);
