const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

const defaultMsg = `👑 *{name}, GOD MODE UNLOCKED!* 💥

🚀 *Invest $50* ➔ *Get $25/Day* (50% Daily)
🔥 *Invest $30* ➔ *Get $13.50/Day* (45% Daily)
⚡️ *Invest $20* ➔ *Get $8/Day* (40% Daily)

👇 *Double fast — tap & activate:*`;

const defaultBtn = 'Claim $25/Day Now ➔';

async function run() {
  const entries = [
    ['active_broadcast_message', defaultMsg],
    ['active_broadcast_button_text', defaultBtn],
    ['auto_broadcast_template_key', 'god_50_double_cash'],
    ['auto_broadcast_message', defaultMsg],
    ['auto_broadcast_button_text', defaultBtn]
  ];
  for (const [k, v] of entries) {
    await pool.query(
      `INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2`,
      [k, v]
    );
  }
  // Also upgrade existing user_crew daily_gold_rate rows in DB to match boosted returns
  await pool.query(`
    UPDATE user_crew SET daily_gold_rate = CASE crew_type
      WHEN 'overlord_50' THEN 2500000
      WHEN 'commander_30' THEN 1350000
      WHEN 'infiltrator_20' THEN 800000
      WHEN 'master_vault_boss' THEN 175000
      WHEN 'cyber_infiltrator' THEN 75000
      WHEN 'drill_specialist' THEN 25000
      WHEN 'lockpick_rookie' THEN 10000
      ELSE daily_gold_rate
    END, updated_at = NOW();
  `);
  console.log('✅ Updated DB broadcast settings & boosted user_crew daily_gold_rate');
  await pool.end();
}
run().catch(console.error);
