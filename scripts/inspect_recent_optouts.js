const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const r = await pool.query(`
    SELECT telegram_id, username, first_name, opted_out_notifications, created_at, updated_at
    FROM users
    WHERE created_at > NOW() - INTERVAL '24 hours'
      AND opted_out_notifications = true
  `);
  console.log('Joined last 24h with opted_out=true:', r.rows);

  const syntheticRemaining = await pool.query(`
    SELECT COUNT(*) FROM users WHERE username LIKE 'user_%' AND first_name LIKE 'Operative%'
  `);
  console.log('Synthetic Operative_* users still in DB:', syntheticRemaining.rows[0].count);

  const neverCollected = await pool.query(`
    SELECT opted_out_notifications, COUNT(*) 
    FROM users 
    GROUP BY opted_out_notifications
  `);
  console.log('Opted-out breakdown:', neverCollected.rows);

  await pool.end();
}
run().catch(console.error);
