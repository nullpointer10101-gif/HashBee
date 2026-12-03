const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

const defaultMsg = `✅ 🚀 *VERIFIED DAILY CASH PAYOUTS LIVE!* 💎

On-chain transparent returns paid every 24H:
💵 *Invest $20* ➔ *Get $4.00 Daily*
🔥 *Invest $30* ➔ *Get $6.00 Daily*
👑 *Invest $50* ➔ *Get $10.00 Daily*

💯 Instant TON / USD₮ / TRX cashouts • Zero fees
👇 *Start your verified daily income now:*`;

const defaultBtn = 'Start Daily Cash Now ➔';

async function run() {
  const entries = [
    ['active_broadcast_message', defaultMsg],
    ['active_broadcast_button_text', defaultBtn],
    ['auto_broadcast_template_key', 'trust_verified_20_40_50'],
    ['auto_broadcast_message', defaultMsg],
    ['auto_broadcast_button_text', defaultBtn]
  ];
  for (const [k, v] of entries) {
    await pool.query(
      `INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2`,
      [k, v]
    );
  }
  console.log('✅ Updated DB broadcast settings to trust_verified_20_40_50');
  await pool.end();
}
run().catch(console.error);
