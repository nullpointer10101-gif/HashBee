const { Client } = require('pg');
const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();
  const res = await client.query(`
    SELECT column_name, column_default, is_nullable, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'users' AND column_name = 'opted_out_notifications'
  `);
  console.log('opted_out_notifications column:', res.rows);

  const stats = await client.query(`
    SELECT 
      count(*) as total,
      count(*) filter (where opted_out_notifications is true) as opted_out_true,
      count(*) filter (where opted_out_notifications is false) as opted_out_false,
      count(*) filter (where opted_out_notifications is null) as opted_out_null
    FROM users
  `);
  console.log('User stats:', stats.rows[0]);

  await client.end();
}
run().catch(console.error);
