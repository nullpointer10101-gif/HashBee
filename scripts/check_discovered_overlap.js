const { Client } = require('pg');
const fs = require('fs');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();
  const discovered = JSON.parse(fs.readFileSync('discovered_tg_ids.json'));
  const res = await client.query(`
    SELECT count(*) FROM users 
    WHERE username LIKE 'user_%' 
    AND telegram_id = ANY($1::bigint[])
  `, [discovered]);
  console.log('Synthetic users matching discovered_tg_ids (from render logs):', res.rows[0].count);

  const realDiscovered = await client.query(`
    SELECT count(*) FROM users 
    WHERE NOT (username LIKE 'user_%') 
    AND telegram_id = ANY($1::bigint[])
  `, [discovered]);
  console.log('Real users matching discovered_tg_ids:', realDiscovered.rows[0].count);

  await client.end();
}
run().catch(console.error);
