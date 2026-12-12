const fs = require('fs');
const { Pool } = require('pg');

const DATABASE_URL = 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres';

async function main() {
  const masterIds = JSON.parse(fs.readFileSync('MASTER_RECOVERED_TELEGRAM_IDS.json', 'utf8'));
  console.log(`Loaded ${masterIds.length} recovered Telegram IDs from MASTER list.`);

  const pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });
  const inDb = await pool.query('SELECT telegram_id FROM users');
  const dbSet = new Set(inDb.rows.map(r => Number(r.telegram_id)));
  console.log(`Currently in Supabase: ${dbSet.size} users`);

  const missing = masterIds.filter(id => !dbSet.has(id));
  console.log(`Ready to be restored into Supabase: ${missing.length} users!`);

  await pool.end();
}

main().catch(console.error);
