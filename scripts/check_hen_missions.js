const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres' });

async function check() {
  try {
    const cols = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'missions'");
    console.log('Missions columns:', cols.rows.map(r => r.column_name));
    
    const res = await pool.query("SELECT id, title, type, status FROM missions WHERE title ILIKE '%hen%' OR description ILIKE '%hen%'");
    console.log('Hen missions in DB:', res.rows);
    
    const campaigns = await pool.query("SELECT id, title, type, status FROM campaigns WHERE title ILIKE '%hen%' OR target ILIKE '%hen%'");
    console.log('Hen campaigns in DB:', campaigns.rows);

    const allMissions = await pool.query("SELECT id, title, type, status FROM missions ORDER BY created_at DESC LIMIT 15");
    console.log('Recent missions in DB:', allMissions.rows);
  } catch (e) {
    console.error(e);
  } finally {
    await pool.end();
  }
}
check();
