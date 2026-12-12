const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const q = await pool.query(`
    SELECT count(*) FROM users
    WHERE opted_out_notifications = true
      AND id NOT IN (SELECT user_id FROM transactions)
      AND id NOT IN (SELECT referrer_id FROM referrals UNION SELECT referred_id FROM referrals)
  `);
  console.log('Opted out users with zero transactions & zero referrals:', q.rows[0].count);

  const synthZero = await pool.query(`
    SELECT count(*) FROM users
    WHERE (username LIKE 'user_%' AND first_name LIKE 'Operative_%')
      AND id NOT IN (SELECT user_id FROM transactions)
      AND id NOT IN (SELECT referrer_id FROM referrals UNION SELECT referred_id FROM referrals)
  `);
  console.log('Synthetic users with zero transactions & zero referrals:', synthZero.rows[0].count);

  await pool.end();
}
run().catch(console.error);
