const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres'
});

async function run() {
  await client.connect();

  const res = await client.query(`
    SELECT 
      count(*) as total,
      count(*) FILTER (WHERE username LIKE 'user_%') as generated_tasky_users,
      count(*) FILTER (WHERE username NOT LIKE 'user_%') as real_named_users,
      count(*) FILTER (WHERE created_at < '2026-11-17 13:00:00+00') as before_today_bulk_insert
    FROM users;
  `);

  console.log('User breakdown:', res.rows[0]);

  // Check transactions & referrals
  const txUsers = await client.query(`SELECT count(DISTINCT user_id) FROM transactions;`);
  const refUsers = await client.query(`SELECT count(DISTINCT referrer_id) as referrers, count(DISTINCT referred_id) as referred FROM referrals;`);
  console.log('Transaction distinct users:', txUsers.rows[0]);
  console.log('Referral distinct users:', refUsers.rows[0]);

  await client.end();
}

run().catch(console.error);
