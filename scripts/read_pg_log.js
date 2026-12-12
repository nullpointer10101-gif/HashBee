const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres'
});

async function run() {
  await client.connect();
  try {
    const res = await client.query("SELECT pg_read_file('postgresql.csv', 0, 1000);");
    console.log('Success reading postgresql.csv!');
    console.log(res.rows[0]);
  } catch (err) {
    console.error('Error reading log:', err.message);
  }
  await client.end();
}

run();
