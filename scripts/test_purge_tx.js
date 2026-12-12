const { Client } = require('pg');
const fs = require('fs');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();
  const discovered = JSON.parse(fs.readFileSync('discovered_tg_ids.json'));

  console.log('Testing purge inside a transaction with ROLLBACK...');
  await client.query('BEGIN');

  try {
    // Create temporary table of IDs to delete
    await client.query(`
      CREATE TEMP TABLE ids_to_delete AS
      SELECT id FROM users
      WHERE 
        (username LIKE 'user_%' AND first_name LIKE 'Operative_%')
        AND telegram_id != ALL($1::bigint[])
        AND id NOT IN (SELECT user_id FROM transactions)
        AND id NOT IN (SELECT referrer_id FROM referrals UNION SELECT referred_id FROM referrals)
    `, [discovered]);

    const countRes = await client.query('SELECT count(*) FROM ids_to_delete');
    console.log('Target users to delete:', countRes.rows[0].count);

    // Clean up foreign key references
    const crewDel = await client.query('DELETE FROM user_crew WHERE user_id IN (SELECT id FROM ids_to_delete)');
    console.log('Deleted from user_crew:', crewDel.rowCount);

    const refNull = await client.query('UPDATE users SET referrer_id = NULL WHERE referrer_id IN (SELECT id FROM ids_to_delete)');
    console.log('Updated users referrer_id to NULL:', refNull.rowCount);

    const userDel = await client.query('DELETE FROM users WHERE id IN (SELECT id FROM ids_to_delete)');
    console.log('Deleted from users:', userDel.rowCount);

    const remaining = await client.query('SELECT count(*) FROM users');
    console.log('Users remaining in DB:', remaining.rows[0].count);

    // Rollback for test
    await client.query('ROLLBACK');
    console.log('Test completed successfully and rolled back cleanly.');
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('Error during purge test:', e);
  } finally {
    await client.end();
  }
}

run().catch(console.error);
