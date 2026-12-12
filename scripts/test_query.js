const { Client } = require('pg');
const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();

  const query = `
    SELECT telegram_id, fn, created_at 
    FROM (
      SELECT DISTINCT ON (telegram_id) telegram_id, COALESCE(first_name, username, '') AS fn, created_at 
      FROM users 
      WHERE telegram_id > 0 AND (status IS NULL OR status != 'banned') 
      ORDER BY telegram_id, created_at DESC
    ) u 
    ORDER BY created_at DESC
  `;
  const res = await client.query(query);
  console.log('Total recipients returned:', res.rows.length);
  console.log('Top 3 newest recipients:', res.rows.slice(0, 3));
  console.log('Bottom 3 oldest recipients:', res.rows.slice(-3));

  await client.end();
}
run().catch(console.error);
