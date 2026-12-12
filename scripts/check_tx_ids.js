const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres'
});

async function run() {
  await client.connect();

  console.log('--- Checking transactions for text IDs ---');
  const tx = await client.query(`
    SELECT description, idempotency_key, ref_id 
    FROM transactions 
    WHERE description ~ '\\d{7,11}' OR idempotency_key ~ '\\d{7,11}'
    LIMIT 100;
  `);
  console.log('Transactions matching numbers:', tx.rowCount);
  for (const r of tx.rows.slice(0, 20)) {
    console.log(r);
  }

  console.log('--- Checking settings table ---');
  const set = await client.query(`SELECT key, value FROM settings;`);
  for (const r of set.rows) {
    if (typeof r.value === 'string' && r.value.match(/\d{8,11}/)) {
      console.log('Setting:', r.key, r.value);
    }
  }

  await client.end();
}

run().catch(console.error);
