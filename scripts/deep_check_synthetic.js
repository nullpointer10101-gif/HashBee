const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();

  console.log('--- Checking Synthetic Users (username LIKE "user_%") ---');

  // Transactions
  const txQuery = `
    SELECT count(DISTINCT u.id) as count
    FROM users u
    JOIN transactions t ON t.user_id = u.id
    WHERE u.username LIKE 'user_%';
  `;
  const txRes = await client.query(txQuery);
  console.log('Synthetic users with transactions:', txRes.rows[0].count);

  // If there are transactions, what are they?
  if (parseInt(txRes.rows[0].count) > 0) {
    const txDetails = await client.query(`
      SELECT t.type, t.description, count(*) 
      FROM transactions t 
      JOIN users u ON u.id = t.user_id 
      WHERE u.username LIKE 'user_%' 
      GROUP BY t.type, t.description;
    `);
    console.log('Transaction breakdown for synthetic users:', txDetails.rows);
  }

  // Check referrals table structure
  const refCols = await client.query(`
    SELECT column_name FROM information_schema.columns WHERE table_name = 'referrals';
  `);
  console.log('Referrals columns:', refCols.rows.map(r => r.column_name).join(', '));

  // Check if any synthetic users are in referrals
  const refQuery = `
    SELECT count(DISTINCT u.id) as count
    FROM users u
    JOIN referrals r ON r.referrer_id = u.id OR r.referred_id = u.id
    WHERE u.username LIKE 'user_%';
  `;
  try {
    const refRes = await client.query(refQuery);
    console.log('Synthetic users in referrals (referrer or referred):', refRes.rows[0].count);
  } catch (e) {
    console.log('Referral query error:', e.message);
  }

  // Check user_crew for synthetic users
  const crewRes = await client.query(`
    SELECT count(*) FROM user_crew uc
    JOIN users u ON u.id = uc.user_id
    WHERE u.username LIKE 'user_%';
  `);
  console.log('Crew rows for synthetic users:', crewRes.rows[0].count);

  // Check real users count
  const realRes = await client.query(`
    SELECT count(*) FROM users WHERE NOT (username LIKE 'user_%');
  `);
  console.log('Real users count (username NOT LIKE "user_%"):', realRes.rows[0].count);

  await client.end();
}

run().catch(console.error);
