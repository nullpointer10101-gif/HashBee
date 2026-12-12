const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  console.log('Cleaning zero-activity failed & synthetic users...');
  await pool.query('BEGIN');
  try {
    const toDeleteRes = await pool.query(`
      SELECT id FROM users
      WHERE ((opted_out_notifications = true) OR (username LIKE 'user_%' AND first_name LIKE 'Operative_%'))
        AND id NOT IN (SELECT user_id FROM transactions)
        AND id NOT IN (SELECT referrer_id FROM referrals UNION SELECT referred_id FROM referrals)
    `);
    const ids = toDeleteRes.rows.map(r => r.id);
    console.log(`Found ${ids.length} zero-activity dead/failed users to clean.`);

    if (ids.length > 0) {
      await pool.query('DELETE FROM user_crew WHERE user_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM mission_completions WHERE user_id = ANY($1::uuid[])', [ids]);
      await pool.query('UPDATE users SET referrer_id = NULL WHERE referrer_id = ANY($1::uuid[])', [ids]);
      const del = await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids]);
      console.log(`Deleted ${del.rowCount} dead/failed users.`);
    }

    await pool.query('COMMIT');
    const remaining = await pool.query('SELECT count(*) FROM users');
    const eligible = await pool.query('SELECT count(*) FROM users WHERE COALESCE(opted_out_notifications, false) = false');
    console.log(`Remaining total users: ${remaining.rows[0].count}`);
    console.log(`Clean eligible recipients: ${eligible.rows[0].count}`);
  } catch (err) {
    await pool.query('ROLLBACK');
    console.error('Error during cleanup:', err);
  } finally {
    await pool.end();
  }
}

run().catch(console.error);
