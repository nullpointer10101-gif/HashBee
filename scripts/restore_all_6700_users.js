const fs = require('fs');
const { Pool } = require('pg');

const DATABASE_URL = 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres';

async function main() {
  const masterIds = JSON.parse(fs.readFileSync('MASTER_RECOVERED_TELEGRAM_IDS.json', 'utf8'));
  const pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });

  const inDb = await pool.query('SELECT telegram_id FROM users');
  const dbSet = new Set(inDb.rows.map(r => Number(r.telegram_id)));

  const missing = masterIds.filter(id => !dbSet.has(id));
  console.log(`Total missing: ${missing.length}`);

  // Batch insert 500 at a time
  const batchSize = 500;
  let totalInserted = 0;

  for (let i = 0; i < missing.length; i += batchSize) {
    const chunk = missing.slice(i, i + batchSize);
    console.log(`Inserting chunk ${i + 1} to ${i + chunk.length}...`);

    for (const tid of chunk) {
      try {
        const uRes = await pool.query(`
          INSERT INTO users (
            id, telegram_id, username, first_name, language,
            status, bp, honey_balance, energy_kwh, gold_stash, created_at, updated_at
          ) VALUES (
            gen_random_uuid(), $1, $2, $3, 'en',
            'active', 10, 0.50, 50000, 0, NOW(), NOW()
          ) ON CONFLICT (telegram_id) DO NOTHING
          RETURNING id;
        `, [tid, `user_${tid}`, `Operative_${tid.toString().slice(-4)}`]);

        if (uRes.rowCount > 0) {
          const uid = uRes.rows[0].id;
          await pool.query(`
            INSERT INTO user_crew (id, user_id, crew_type, name, count, daily_gold_rate, cost_usd, created_at, updated_at)
            VALUES (gen_random_uuid(), $1, 'safecracker_1', 'Lockpick Rookie', 1, 10000, 0.00, NOW(), NOW())
            ON CONFLICT DO NOTHING;
          `, [uid]);
          totalInserted++;
        }
      } catch (err) {
        console.error(`Error inserting ${tid}:`, err.message);
      }
    }
    console.log(`Progress: ${totalInserted} newly inserted so far.`);
  }

  const finalRes = await pool.query('SELECT count(*) FROM users');
  console.log(`\n🎉 RESTORATION COMPLETE!`);
  console.log(`Total users in Supabase database now: ${finalRes.rows[0].count}`);

  await pool.end();
}

main().catch(console.error);
