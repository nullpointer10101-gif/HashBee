const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres' });

async function check() {
  try {
    const total = await pool.query("SELECT count(*) FROM users");
    const valid = await pool.query("SELECT count(*) FROM users WHERE telegram_id > 0 AND (status IS NULL OR status != 'banned') AND COALESCE(opted_out_notifications, false) = false");
    const optedOut = await pool.query("SELECT count(*) FROM users WHERE opted_out_notifications = true");
    const sample = await pool.query("SELECT telegram_id, username, first_name, created_at, opted_out_notifications FROM users ORDER BY created_at DESC LIMIT 10");
    console.log('Total in users table:', total.rows[0].count);
    console.log('Eligible for broadcast (non-opted-out, valid):', valid.rows[0].count);
    console.log('Opted out (failed/blocked):', optedOut.rows[0].count);
    console.log('Recent 10 users:', sample.rows);
  } catch (e) {
    console.error(e);
  } finally {
    await pool.end();
  }
}
check();
