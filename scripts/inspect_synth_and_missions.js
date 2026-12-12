const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const synth = await pool.query(`
    SELECT id, telegram_id, username, first_name, created_at 
    FROM users 
    WHERE (username LIKE 'user_%' AND first_name LIKE 'Operative_%')
  `);
  console.log('46 Synthetic users:', synth.rows);

  const missions = await pool.query("SELECT id, title, type FROM missions");
  console.log('Current missions in DB:', missions.rows);

  await pool.end();
}

run().catch(console.error);
