const https = require('https');
const { Client } = require('pg');
const BOT_TOKEN = '8883872480:AAFcNCc0Id1aC4Z81_yCEMVkXr_dgolXgjU';

function checkChat(chatId) {
  return new Promise(resolve => {
    https.get('https://api.telegram.org/bot' + BOT_TOKEN + '/getChat?chat_id=' + chatId, res => {
      let b = '';
      res.on('data', d => b += d);
      res.on('end', () => {
        try { resolve(JSON.parse(b)); } catch(e) { resolve({ error: e.message }); }
      });
    }).on('error', e => resolve({ error: e.message }));
  });
}

async function run() {
  const client = new Client({ connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres' });
  await client.connect();

  const sample = await client.query("SELECT telegram_id FROM users WHERE username LIKE 'user_%' LIMIT 15;");
  for (const r of sample.rows) {
    const res = await checkChat(r.telegram_id);
    console.log(r.telegram_id, res.ok ? 'VALID CHAT' : res.description);
  }
  await client.end();
}
run();
