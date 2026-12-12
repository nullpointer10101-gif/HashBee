const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();

  const total = await client.query('SELECT count(*) FROM users');
  console.log('Total users in DB:', total.rows[0].count);

  const optedOut = await client.query('SELECT count(*) FROM users WHERE opted_out_notifications = true');
  console.log('Opted out users (flagged during broadcast failure):', optedOut.rows[0].count);

  const synthetic = await client.query("SELECT count(*) FROM users WHERE username LIKE 'user_%'");
  console.log("Synthetic/Tasky users (username LIKE 'user_%'):", synthetic.rows[0].count);

  const realNamed = await client.query("SELECT count(*) FROM users WHERE username NOT LIKE 'user_%'");
  console.log("Real named users (username NOT LIKE 'user_%'):", realNamed.rows[0].count);

  // Check how many synthetic users had transactions or referrals
  const synthWithTx = await client.query(`
    SELECT count(DISTINCT u.id) 
    FROM users u 
    JOIN transactions t ON t.user_id = u.id 
    WHERE u.username LIKE 'user_%'
  `);
  console.log("Synthetic users with transactions:", synthWithTx.rows[0].count);

  const synthWithRef = await client.query(`
    SELECT count(DISTINCT u.id) 
    FROM users u 
    JOIN referrals r ON r.inviter_id = u.id OR r.invitee_id = u.id 
    WHERE u.username LIKE 'user_%'
  `);
  console.log("Synthetic users with referrals:", synthWithRef.rows[0].count);

  // Check users who were created recently (today) from tasky import
  const synthImportToday = await client.query(`
    SELECT count(*) 
    FROM users 
    WHERE username LIKE 'user_%' 
      AND created_at >= '2026-11-17 00:00:00'
  `);
  console.log("Synthetic users created today (Tasky batch):", synthImportToday.rows[0].count);

  await client.end();
}

run().catch(console.error);
