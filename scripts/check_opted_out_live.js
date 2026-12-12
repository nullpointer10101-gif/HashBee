const { Pool } = require('pg');
const https = require('https');
const fs = require('fs');

const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

const BOT_TOKEN = fs.readFileSync('scripts/full_system_recheck.js', 'utf8').match(/BOT_TOKEN\s*=\s*'([^']+)'/)[1];

function checkChat(chatId) {
  return new Promise((resolve) => {
    https.get(`https://api.telegram.org/bot${BOT_TOKEN}/getChat?chat_id=${chatId}`, res => {
      let b = ''; res.on('data', d => b += d); res.on('end', () => {
        try { resolve(JSON.parse(b)); } catch { resolve({ ok: false }); }
      });
    }).on('error', () => resolve({ ok: false }));
  });
}

async function run() {
  const optedOutActive = await pool.query(`
    SELECT telegram_id, username, first_name, updated_at, created_at
    FROM users
    WHERE opted_out_notifications = true
    ORDER BY updated_at DESC
    LIMIT 25
  `);
  console.log('Most recently active opted_out users (top 25):');
  for (const u of optedOutActive.rows) {
    const tg = await checkChat(u.telegram_id);
    console.log(u.telegram_id, u.username || u.first_name, 'updated:', u.updated_at.toISOString(), 'tg getChat ok:', tg.ok, tg.description || '');
  }

  const kanzx = await pool.query(`SELECT telegram_id, opted_out_notifications, status FROM users WHERE telegram_id = 6446145632`);
  console.log('Admin 6446145632 in DB:', kanzx.rows);

  await pool.end();
}
run().catch(console.error);
