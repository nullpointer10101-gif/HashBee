const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const check = await pool.query(`
    SELECT count(*) FROM users 
    WHERE (username LIKE 'user_%' AND first_name LIKE 'Operative_%')
      AND id IN (SELECT user_id FROM transactions)
  `);
  console.log('Synthetic users with transactions:', check.rows[0].count);

  const check2 = await pool.query(`
    SELECT count(*) FROM users 
    WHERE (username LIKE 'user_%' AND first_name LIKE 'Operative_%')
      AND (id IN (SELECT referrer_id FROM referrals) OR id IN (SELECT referred_id FROM referrals))
  `);
  console.log('Synthetic users with referrals:', check2.rows[0].count);

  await pool.end();
}
run().catch(console.error);
