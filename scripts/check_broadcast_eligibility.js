const { Client } = require('pg');
const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();

  const total = await client.query('SELECT count(*) FROM users');
  console.log('Total users in DB:', total.rows[0].count);

  const broadcastEligible = await client.query(`
    SELECT count(DISTINCT telegram_id) 
    FROM users 
    WHERE telegram_id > 0 
      AND (status IS NULL OR status != 'banned') 
      AND (opted_out_notifications IS NOT TRUE)
  `);
  console.log('Broadcast eligible users with (opted_out_notifications IS NOT TRUE):', broadcastEligible.rows[0].count);

  const allActive = await client.query(`
    SELECT count(DISTINCT telegram_id) 
    FROM users 
    WHERE telegram_id > 0 
      AND (status IS NULL OR status != 'banned')
  `);
  console.log('All active users (without opted_out check):', allActive.rows[0].count);

  const recentTotal = await client.query(`
    SELECT count(*) 
    FROM users 
    WHERE created_at >= NOW() - INTERVAL '48 hours'
  `);
  console.log('Users joined in last 48 hours:', recentTotal.rows[0].count);

  const recentOptedOut = await client.query(`
    SELECT count(*) 
    FROM users 
    WHERE created_at >= NOW() - INTERVAL '48 hours' 
      AND opted_out_notifications IS TRUE
  `);
  console.log('Users joined in last 48 hours who have opted_out_notifications = true:', recentOptedOut.rows[0].count);

  await client.end();
}
run().catch(console.error);
