const { Client } = require('pg');
const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();
  const settings = await client.query("SELECT key, value FROM settings WHERE key LIKE '%broadcast%'");
  console.log('Broadcast settings:', settings.rows);
  await client.end();
}
run().catch(console.error);
