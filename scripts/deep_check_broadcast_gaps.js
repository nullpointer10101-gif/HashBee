const { Pool } = require('pg');
const fs = require('fs');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const optRecent = await pool.query(`
    SELECT COUNT(*) FROM users 
    WHERE opted_out_notifications = true 
      AND updated_at > NOW() - INTERVAL '7 days'
  `);
  console.log('Opted-out users active in last 7 days:', optRecent.rows[0].count);

  const dupTg = await pool.query(`
    SELECT COUNT(*) FROM (
      SELECT telegram_id FROM users GROUP BY telegram_id HAVING COUNT(*) > 1
    ) d
  `);
  console.log('Duplicate telegram_id rows:', dupTg.rows[0].count);

  // Check if any users exist in other tables or missing from users
  const tables = ['analytics_events', 'transactions', 'withdrawals'];
  for (const t of tables) {
    try {
      const r = await pool.query(`SELECT COUNT(DISTINCT user_id) FROM ${t} WHERE user_id NOT IN (SELECT id FROM users)`);
      console.log(`Orphan user_ids in ${t}:`, r.rows[0].count);
    } catch (e) {}
  }

  // Check MASTER_RECOVERED_TELEGRAM_IDS.json if present
  if (fs.existsSync('MASTER_RECOVERED_TELEGRAM_IDS.json')) {
    const master = JSON.parse(fs.readFileSync('MASTER_RECOVERED_TELEGRAM_IDS.json', 'utf8'));
    console.log('MASTER_RECOVERED_TELEGRAM_IDS count:', master.length);
  }
  await pool.end();
}
run().catch(console.error);
