const { Client } = require('pg');
const fs = require('fs');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();

  // 1. Total users
  const total = await client.query('SELECT count(*) FROM users');
  console.log('Total users:', total.rows[0].count);

  // 2. Breakdown by username pattern
  const taskyPattern = await client.query("SELECT count(*) FROM users WHERE username LIKE 'user_%' AND first_name LIKE 'Operative_%'");
  console.log("Users with username LIKE 'user_%' AND first_name LIKE 'Operative_%':", taskyPattern.rows[0].count);

  const realNamed = await client.query("SELECT count(*) FROM users WHERE NOT (username LIKE 'user_%' AND first_name LIKE 'Operative_%')");
  console.log("Users with real username/name:", realNamed.rows[0].count);

  // 3. Check discovered_tg_ids.json overlap
  let discoveredIds = [];
  if (fs.existsSync('discovered_tg_ids.json')) {
    discoveredIds = JSON.parse(fs.readFileSync('discovered_tg_ids.json', 'utf8'));
  }
  console.log("discovered_tg_ids count:", discoveredIds.length);

  // How many discovered_tg_ids are in users table?
  const inDiscovered = await client.query('SELECT count(*) FROM users WHERE telegram_id = ANY($1::bigint[])', [discoveredIds]);
  console.log("Users matching discovered_tg_ids:", inDiscovered.rows[0].count);

  // 4. Users with transactions
  const withTx = await client.query('SELECT count(DISTINCT user_id) FROM transactions');
  console.log("Users in transactions table:", withTx.rows[0].count);

  // 5. Users with withdrawal requests
  const withWd = await client.query('SELECT count(DISTINCT user_id) FROM withdrawal_requests');
  console.log("Users in withdrawal_requests table:", withWd.rows[0].count);

  // 6. Inspect referrals table schema
  const refCols = await client.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'referrals'
  `);
  console.log("Referrals table columns:", refCols.rows.map(r => r.column_name).join(', '));

  await client.end();
}

run().catch(console.error);
