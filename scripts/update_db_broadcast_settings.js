const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

const defaultMsg = `🎉 *{name}, HUGE NEWS FOR MINERS!* 🔥
━━━━━━━━━━━━━━━━━
💸 *FREE LIFETIME WITHDRAWALS* 💎
▸ Complete *Daily Ads for 10 Days* ✅
▸ Now *35 Daily Ads* unlocked every 24h! 🚀
▸ Or activate any *$5+ Miner* for *Instant Cashouts* + *35%–50%/Day* 💰

👇 *Start your 10-day streak today:*`;

const defaultBtn = 'Unlock Free Withdrawals ➔';

async function run() {
  const entries = [
    ['active_broadcast_message', defaultMsg],
    ['active_broadcast_button_text', defaultBtn],
    ['auto_broadcast_template_key', 'god_free_withdraw_10d_ads'],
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
