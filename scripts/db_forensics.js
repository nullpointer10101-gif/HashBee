const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres'
});

async function run() {
  await client.connect();
  console.log('Connected to Supabase');

  const stats = await client.query(`
    SELECT schemaname, relname, n_live_tup, n_dead_tup, last_vacuum, last_autovacuum
    FROM pg_stat_user_tables;
  `);
  console.log('--- USER TABLES & DEAD TUPLES ---');
  console.table(stats.rows);

  const allTables = await client.query(`
    SELECT table_schema, table_name 
    FROM information_schema.tables 
    WHERE table_schema NOT IN ('information_schema', 'pg_catalog');
  `);
  console.log('--- ALL TABLES ---');
  console.table(allTables.rows);

  // Check row counts of everything in public
  for (const row of allTables.rows) {
    try {
      const countRes = await client.query(`SELECT count(*) FROM "${row.table_schema}"."${row.table_name}"`);
      console.log(`${row.table_schema}.${row.table_name}: ${countRes.rows[0].count} rows`);
    } catch (e) {
      console.log(`${row.table_schema}.${row.table_name}: error reading - ${e.message}`);
    }
  }

  await client.end();
}

run().catch(console.error);
