const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres' });

async function deleteHenTask() {
  try {
    console.log('Searching for hen tasks in database...');
    const searchRes = await pool.query("SELECT id, title FROM missions WHERE title ILIKE '%hen%' OR description ILIKE '%hen%'");
    console.log('Found:', searchRes.rows);

    if (searchRes.rows.length > 0) {
      for (const row of searchRes.rows) {
        // Delete dependent completions first
        await pool.query("DELETE FROM mission_completions WHERE mission_id = $1", [row.id]).catch((e) => console.log('completions err:', e.message));
        await pool.query("DELETE FROM user_missions WHERE mission_id = $1", [row.id]).catch((e) => console.log('user_missions err:', e.message));
        const delRes = await pool.query("DELETE FROM missions WHERE id = $1", [row.id]);
        console.log(`✅ Permanently deleted mission ${row.id} ("${row.title}"): ${delRes.rowCount} row(s) deleted.`);
      }
    }

    // Check campaigns table as well
    const campRes = await pool.query("DELETE FROM campaigns WHERE title ILIKE '%hen%' OR target ILIKE '%hen%'");
    console.log(`Deleted hen campaigns: ${campRes.rowCount} row(s) deleted.`);

    // Check remaining missions
    const verify = await pool.query("SELECT id, title, type, status FROM missions WHERE title ILIKE '%hen%'");
    console.log('Verification check (should be empty):', verify.rows);
  } catch (err) {
    console.error('Error during deletion:', err);
  } finally {
    await pool.end();
  }
}

deleteHenTask();
