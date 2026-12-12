const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const deps = await pool.query(`
    SELECT t.user_id, u.telegram_id, u.username, t.type, t.amount, t.currency, t.description, t.created_at
    FROM transactions t
    JOIN users u ON u.id = t.user_id
    WHERE t.type IN ('deposit', 'deposit_balance', 'plan_purchase', 'crew_purchase')
    ORDER BY t.created_at DESC
    LIMIT 30
  `);
  console.log('Recent deposit/plan/crew tx:', deps.rows);

  const crews = await pool.query(`
    SELECT uc.crew_type, uc.cost_usd, COUNT(*) as holders
    FROM user_crew uc
    GROUP BY uc.crew_type, uc.cost_usd
    ORDER BY uc.cost_usd DESC
  `);
  console.log('Current user_crew distribution:', crews.rows);

  await pool.end();
}
run().catch(console.error);
