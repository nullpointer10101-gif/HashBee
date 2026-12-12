const { Client } = require('pg');
const fs = require('fs');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();
  const discovered = JSON.parse(fs.readFileSync('discovered_tg_ids.json'));

  console.log('🚀 Executing Live Purge of False/Failed Synthetic Users...');
  await client.query('BEGIN');

  try {
    // 1. Create temporary table of false synthetic IDs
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
    const toDeleteCount = parseInt(countRes.rows[0].count, 10);
    console.log(`Identified ${toDeleteCount} false/synthetic user IDs to purge.`);

    if (toDeleteCount === 0) {
      console.log('No synthetic users to delete.');
      await client.query('ROLLBACK');
      return;
    }

    // 2. Delete associated crew records
    const crewDel = await client.query('DELETE FROM user_crew WHERE user_id IN (SELECT id FROM ids_to_delete)');
    console.log(`✅ Removed ${crewDel.rowCount} synthetic records from user_crew.`);

    // 3. Clear any referrer_id links in users table
    const refNull = await client.query('UPDATE users SET referrer_id = NULL WHERE referrer_id IN (SELECT id FROM ids_to_delete)');
    console.log(`✅ Cleared ${refNull.rowCount} dangling referrer links in users.`);

    // 4. Delete the false users
    const userDel = await client.query('DELETE FROM users WHERE id IN (SELECT id FROM ids_to_delete)');
    console.log(`✅ Purged ${userDel.rowCount} false user records from users table.`);

    // 5. Commit transaction
    await client.query('COMMIT');
    console.log('🎉 TRANSACTION COMMITTED SUCCESSFULLY!');

    // 6. Verify final database state
    const finalCount = await client.query('SELECT count(*) FROM users');
    const realNamed = await client.query("SELECT count(*) FROM users WHERE NOT (username LIKE 'user_%' AND first_name LIKE 'Operative_%')");
    console.log('==============================================');
    console.log(`TOTAL CLEAN OPERATIVES REMAINING IN DB: ${finalCount.rows[0].count}`);
    console.log(`VERIFIED NAMED OPERATIVES: ${realNamed.rows[0].count}`);
    console.log('==============================================');

  } catch (e) {
    await client.query('ROLLBACK');
    console.error('❌ Error during purge, transaction rolled back:', e);
  } finally {
    await client.end();
  }
}

run().catch(console.error);
