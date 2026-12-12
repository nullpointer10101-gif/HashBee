const { Client } = require('pg');
const client = new Client({ connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres', ssl: { rejectUnauthorized: false } });

async function main() {
  await client.connect();
  const tables = await client.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    ORDER BY table_name;
  `);

  console.log('--- Database Tables & Row Counts ---');
  for (const t of tables.rows) {
    try {
      const c = await client.query(`SELECT count(*) FROM "${t.table_name}"`);
      console.log(`${t.table_name}: ${c.rows[0].count}`);
    } catch(e) {
      console.log(`${t.table_name}: error ${e.message}`);
    }
  }

  // Also check if any other schema exists
  const schemas = await client.query(`
    SELECT schema_name FROM information_schema.schemata 
    WHERE schema_name NOT IN ('information_schema', 'pg_catalog', 'pg_toast');
  `);
  console.log('Schemas:', schemas.rows.map(r => r.schema_name));

  await client.end();
}

main().catch(console.error);
