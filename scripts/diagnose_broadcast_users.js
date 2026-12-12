const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const counts = await pool.query(`
    SELECT 
      COUNT(*) AS total,
      COUNT(*) FILTER (WHERE telegram_id > 0) AS positive_tg,
      COUNT(*) FILTER (WHERE COALESCE(opted_out_notifications, false) = false) AS not_opted_out,
      COUNT(*) FILTER (WHERE opted_out_notifications = true) AS opted_out,
      COUNT(*) FILTER (WHERE status = 'banned') AS banned,
      COUNT(*) FILTER (WHERE telegram_id > 0 AND (status IS NULL OR status != 'banned') AND COALESCE(opted_out_notifications, false) = false) AS eligible_broadcast
    FROM users
  `);
  console.log('User counts:', counts.rows[0]);

  const latest = await pool.query(`
    SELECT telegram_id, username, first_name, status, opted_out_notifications, created_at 
    FROM users 
    ORDER BY created_at DESC 
    LIMIT 15
  `);
  console.log('Latest 15 users:', latest.rows);

  const today = await pool.query(`
    SELECT COUNT(*) FROM users WHERE created_at > NOW() - INTERVAL '24 hours'
  `);
  console.log('Users joined in last 24h:', today.rows[0].count);

  const settings = await pool.query(`SELECT key, LEFT(value, 120) as val FROM settings WHERE key LIKE '%broadcast%'`);
  console.log('Broadcast settings:', settings.rows);

  await pool.end();
}
run().catch(console.error);
