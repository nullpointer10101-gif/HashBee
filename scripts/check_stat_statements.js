const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres'
});

async function run() {
  await client.connect();
  const res = await client.query(`
    SELECT query, calls, rows
    FROM extensions.pg_stat_statements
    WHERE query ILIKE '%users%' OR query ILIKE '%telegram%'
    ORDER BY calls DESC
    LIMIT 100;
  `);
  for (const r of res.rows) {
    console.log(`[calls=${r.calls}, rows=${r.rows}] ${r.query.slice(0, 300)}`);
  }
  await client.end();
}

run().catch(console.error);
