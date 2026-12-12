const https = require('https');
const { Pool } = require('pg');

async function run() {
  const pool = new Pool({
    connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
    ssl: { rejectUnauthorized: false }
  });

  const ids = [
    { id: 6948053067, username: 'Samannamipuor', first_name: '⏳MY AGE APP' },
    { id: 6561535199, username: 'Datzahu', first_name: 'Đạt Nguyễn' }
  ];

  for (const u of ids) {
    await pool.query(`
      INSERT INTO users (id, telegram_id, username, first_name, language, status, bp, honey_balance, energy_kwh, gold_stash, created_at, updated_at)
      VALUES (gen_random_uuid(), $1, $2, $3, 'en', 'active', 10, 0.50, 50000, 0, NOW(), NOW())
      ON CONFLICT (telegram_id) DO UPDATE SET updated_at = NOW();
    `, [u.id, u.username, u.first_name]);
  }
  console.log('Inserted active users');
  await pool.end();

  // Re-enable webhook
  https.get('https://api.telegram.org/bot8883872480:AAFcNCc0Id1aC4Z81_yCEMVkXr_dgolXgjU/setWebhook?url=https://hashbee1.onrender.com/bot/webhook', res => {
    let b = '';
    res.on('data', d => b += d);
    res.on('end', () => console.log('Webhook set:', b));
  });
}
run();
