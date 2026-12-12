const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const optOutCount = await pool.query('SELECT count(*) FROM users WHERE opted_out_notifications = true');
  console.log('Opted out (failed/blocked) users count:', optOutCount.rows[0].count);

  const sampleFailed = await pool.query(`
    SELECT id, telegram_id, username, first_name, honey_balance, bp, created_at 
    FROM users 
    WHERE opted_out_notifications = true 
    LIMIT 10
  `);
  console.log('Sample opted-out users:', sampleFailed.rows);

  // Check if any opted-out users have transactions or referrals
  const withTx = await pool.query(`
    SELECT count(DISTINCT u.id) 
    FROM users u 
    JOIN transactions t ON t.user_id = u.id 
    WHERE u.opted_out_notifications = true
  `);
  console.log('Opted-out users with transactions:', withTx.rows[0].count);

  const withReferrals = await pool.query(`
    SELECT count(DISTINCT u.id) 
    FROM users u 
    JOIN referrals r ON r.referrer_id = u.id OR r.referred_id = u.id 
    WHERE u.opted_out_notifications = true
  `);
  console.log('Opted-out users with referrals:', withReferrals.rows[0].count);

  // Check synthetic users
  const synth = await pool.query(`
    SELECT count(*) 
    FROM users 
    WHERE (username LIKE 'user_%' AND first_name LIKE 'Operative_%')
  `);
  console.log('Synthetic pattern users count:', synth.rows[0].count);

  // Check missions for hen
  const missions = await pool.query("SELECT id, title, category FROM missions WHERE title ILIKE '%hen%'");
  console.log('Missions with hen:', missions.rows);

  await pool.end();
}

run().catch(console.error);
