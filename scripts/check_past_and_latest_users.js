const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const dbRes = await pool.query('SELECT telegram_id, opted_out_notifications, status, created_at FROM users');
  const dbSet = new Set(dbRes.rows.map(r => String(r.telegram_id)));
  console.log('DB total rows:', dbRes.rows.length);

  // Check created_at ranges
  const recent = dbRes.rows.filter(r => new Date(r.created_at) > new Date(Date.now() - 24 * 3600 * 1000));
  console.log('Joined last 24h:', recent.length, 'optedOut among them:', recent.filter(r => r.opted_out_notifications).length);

  // Check files
  for (const fname of ['MASTER_RECOVERED_TELEGRAM_IDS.json', 'discovered_tg_ids.json', 'tasky_backup_ids.json', 'chrome_cache_ids.json']) {
    if (fs.existsSync(fname)) {
      const arr = JSON.parse(fs.readFileSync(fname, 'utf8'));
      const missing = arr.filter(id => !dbSet.has(String(id)));
      console.log(fname, 'total:', arr.length, 'missing from DB:', missing.length);
    }
  }

  // Check opted_out_notifications breakdown
  const optRows = dbRes.rows.filter(r => r.opted_out_notifications);
  console.log('Total opted_out_notifications = true:', optRows.length);

  await pool.end();
}
run().catch(console.error);
