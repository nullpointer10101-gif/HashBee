const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});
async function run() {
  const total = await pool.query('SELECT count(*) FROM users');
  console.log('Total users:', total.rows[0].count);
  const synthetic = await pool.query("SELECT count(*) FROM users WHERE username LIKE 'user_%' AND first_name LIKE 'Operative_%'");
  console.log('Synthetic/recovered pattern:', synthetic.rows[0].count);
  const realNamed = await pool.query("SELECT count(*) FROM users WHERE NOT (username LIKE 'user_%' AND first_name LIKE 'Operative_%')");
  console.log('Real named:', realNamed.rows[0].count);
  const byOpt = await pool.query('SELECT opted_out_notifications, count(*) FROM users GROUP BY opted_out_notifications');
  console.log('By opt out:', byOpt.rows);
  const recent = await pool.query("SELECT telegram_id, username, first_name, created_at, opted_out_notifications FROM users ORDER BY created_at DESC LIMIT 5");
  console.log('Recent 5 users:', recent.rows);
  await pool.end();
}
run();
