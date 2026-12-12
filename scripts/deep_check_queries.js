const { Client } = require('pg');
const fs = require('fs');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres'
});

async function run() {
  await client.connect();

  const res = await client.query(`
    SELECT query, calls, rows
    FROM extensions.pg_stat_statements
    ORDER BY calls DESC;
  `);

  console.log(`Total queries tracked in pg_stat_statements: ${res.rows.length}`);

  const foundIds = new Set();
  for (const row of res.rows) {
    const q = row.query;
    // Look for numbers 8-10 digits long
    const matches = q.matchAll(/\b([1-8]\d{8,9})\b/g);
    for (const m of matches) {
      const id = parseInt(m[1], 10);
      if (id > 100000000 && id < 8999999999) {
        foundIds.add(id);
      }
    }
  }

  console.log(`Found ${foundIds.size} unique IDs directly in SQL query texts`);
  if (foundIds.size > 0) {
    console.log(Array.from(foundIds));
  }

  await client.end();
}

run().catch(console.error);
