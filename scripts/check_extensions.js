const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres'
});

async function run() {
  await client.connect();

  console.log('--- EXTENSIONS ---');
  const res = await client.query(`
    SELECT name, default_version, installed_version, comment 
    FROM pg_available_extensions 
    WHERE name IN ('pageinspect', 'pg_dirtyread', 'pg_walinspect', 'pg_stat_statements');
  `);
  console.log(res.rows);

  console.log('--- ALL INSTALLED EXTENSIONS ---');
  const inst = await client.query(`SELECT extname, extversion FROM pg_extension;`);
  console.log(inst.rows);

  await client.end();
}

run().catch(console.error);
