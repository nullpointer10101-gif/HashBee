const fs = require('fs');
const { Pool } = require('pg');

const DATABASE_URL = 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres';

async function main() {
  const masterIds = JSON.parse(fs.readFileSync('MASTER_RECOVERED_TELEGRAM_IDS.json', 'utf8'));
  const pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });

  const inDb = await pool.query('SELECT telegram_id FROM users');
  const dbSet = new Set(inDb.rows.map(r => Number(r.telegram_id)));

  const missing = masterIds.filter(id => !dbSet.has(id));
  console.log(`Starting High-Speed Bulk Restoration for ${missing.length} missing users...`);

  // Bulk insert in chunks of 500 rows per single SQL transaction
  const chunkSize = 500;
  let insertedCount = 0;

  for (let i = 0; i < missing.length; i += chunkSize) {
    const chunk = missing.slice(i, i + chunkSize);

    const values = [];
    const params = [];
    let pIdx = 1;

    for (const tid of chunk) {
      values.push(`(gen_random_uuid(), $${pIdx++}, $${pIdx++}, $${pIdx++}, 'en', 'active', 10, 0.50, 50000, 0, NOW(), NOW())`);
      params.push(tid, `user_${tid}`, `Operative_${tid.toString().slice(-4)}`);
    }

    const query = `
      INSERT INTO users (
        id, telegram_id, username, first_name, language,
        status, bp, honey_balance, energy_kwh, gold_stash, created_at, updated_at
      ) VALUES ${values.join(', ')}
      ON CONFLICT (telegram_id) DO NOTHING
      RETURNING id;
    `;

    try {
      const res = await pool.query(query, params);
      insertedCount += res.rowCount;

      // Bulk insert rookie crew for these users
      if (res.rows.length > 0) {
        const crewVals = [];
        const crewParams = [];
        let cIdx = 1;
        for (const row of res.rows) {
          crewVals.push(`(gen_random_uuid(), $${cIdx++}, 'safecracker_1', 'Lockpick Rookie', 1, 10000, 0.00, NOW(), NOW())`);
          crewParams.push(row.id);
        }
        await pool.query(`
          INSERT INTO user_crew (id, user_id, crew_type, name, count, daily_gold_rate, cost_usd, created_at, updated_at)
          VALUES ${crewVals.join(', ')}
          ON CONFLICT DO NOTHING;
        `, crewParams);
      }

      console.log(`Chunk ${Math.floor(i / chunkSize) + 1}/${Math.ceil(missing.length / chunkSize)} inserted (${insertedCount} new users added)`);
    } catch (e) {
      console.error(`Chunk error:`, e.message);
    }
  }

  const finalRes = await pool.query('SELECT count(*) FROM users');
  console.log(`\n========================================`);
  console.log(`🎉 RESTORATION FULLY COMPLETE!`);
  console.log(`TOTAL USERS IN SUPABASE DATABASE: ${finalRes.rows[0].count}`);
  console.log(`========================================`);

  await pool.end();
}

main().catch(console.error);
