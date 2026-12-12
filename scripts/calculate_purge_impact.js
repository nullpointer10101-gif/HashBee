const { Client } = require('pg');
const fs = require('fs');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();

  const discovered = JSON.parse(fs.readFileSync('discovered_tg_ids.json'));

  // 1. Total users
  const total = await client.query('SELECT count(*) FROM users');
  console.log('Total current users in DB:', total.rows[0].count);

  // 2. Count of users to KEEP
  const keepRes = await client.query(`
    SELECT count(*) FROM users
    WHERE 
      NOT (username LIKE 'user_%' AND first_name LIKE 'Operative_%')
      OR telegram_id = ANY($1::bigint[])
      OR id IN (SELECT user_id FROM transactions)
      OR id IN (SELECT referrer_id FROM referrals UNION SELECT referred_id FROM referrals)
  `, [discovered]);
  console.log('Real / Active Users to KEEP:', keepRes.rows[0].count);

  // 3. Count of false / failed synthetic users to DELETE
  const deleteRes = await client.query(`
    SELECT count(*) FROM users
    WHERE 
      (username LIKE 'user_%' AND first_name LIKE 'Operative_%')
      AND telegram_id != ALL($1::bigint[])
      AND id NOT IN (SELECT user_id FROM transactions)
      AND id NOT IN (SELECT referrer_id FROM referrals UNION SELECT referred_id FROM referrals)
  `, [discovered]);
  console.log('False / Failed Synthetic Users to DELETE:', deleteRes.rows[0].count);

  await client.end();
}

run().catch(console.error);
