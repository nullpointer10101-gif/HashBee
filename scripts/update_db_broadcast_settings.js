const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

const defaultMsg = `🔥 *{name}, MAKE DAILY CASH ON AUTOPILOT!* 💰

💵 *Invest $20* ➔ *Get $4/Day*
💎 *Invest $30* ➔ *Get $6/Day*
👑 *Invest $50* ➔ *Get $10/Day*

👇 *Tap & start earning today:*`;

const defaultBtn = 'Start Earning Cash ➔';

async function run() {
  const entries = [
    ['active_broadcast_message', defaultMsg],
    ['active_broadcast_button_text', defaultBtn],
    ['auto_broadcast_template_key', 'short_20_40_50_cash'],
    ['auto_broadcast_message', defaultMsg],
    ['auto_broadcast_button_text', defaultBtn]
  ];
  for (const [k, v] of entries) {
    await pool.query(
      `INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2`,
      [k, v]
    );
  }
  console.log('✅ Updated DB broadcast settings to short_20_40_50_cash');
  await pool.end();
}
run().catch(console.error);
