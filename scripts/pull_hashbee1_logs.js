const https = require('https');
const { Pool } = require('pg');

const RENDER_API_KEY = 'rnd_mNBPRoWdCxKYkZKBFWYUGtYOpufM';
const OWNER_ID = 'tea-dauh929srm7s73c8r4vg';
const SERVICE_ID = 'srv-dauha0ugekts73efbshg'; // HashBee1
const BOT_ID = 8883872480;

const DATABASE_URL = 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres';

function fetchLogPage(filterText, startTime, endTime) {
  return new Promise((resolve, reject) => {
    let url = `https://api.render.com/v1/logs?ownerId=${OWNER_ID}&resource=${SERVICE_ID}&limit=500&direction=forward`;
    if (filterText) url += `&text=${encodeURIComponent(filterText)}`;
    if (startTime) url += `&startTime=${encodeURIComponent(startTime)}`;
    if (endTime) url += `&endTime=${encodeURIComponent(endTime)}`;

    https.get(url, {
      headers: {
        'Authorization': `Bearer ${RENDER_API_KEY}`,
        'Accept': 'application/json'
      }
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve(parsed);
        } catch (e) {
          reject(new Error(`Failed to parse response: ${body.slice(0, 200)}`));
        }
      });
    }).on('error', reject);
  });
}

function extractUserIds(text) {
  const ids = new Set();
  if (!text) return ids;

  // 1. "user 123456789" or "user: 123456789"
  const userMatches = text.matchAll(/user[:\s]+(\d{6,12})/gi);
  for (const m of userMatches) {
    const id = parseInt(m[1], 10);
    if (id !== BOT_ID && id > 10000000 && id < 9999999999) ids.add(id);
  }

  // 2. "ref=123456789" or "ref: 123456789"
  const refMatches = text.matchAll(/ref[=:\s]+(\d{6,12})/gi);
  for (const m of refMatches) {
    const id = parseInt(m[1], 10);
    if (id !== BOT_ID && id > 10000000 && id < 9999999999) ids.add(id);
  }

  // 3. "UID 123456789"
  const uidMatches = text.matchAll(/UID[:\s]+(\d{6,12})/gi);
  for (const m of uidMatches) {
    const id = parseInt(m[1], 10);
    if (id !== BOT_ID && id > 10000000 && id < 9999999999) ids.add(id);
  }

  // 4. "telegram_id": 123456789
  const tgMatches = text.matchAll(/telegram_id["'\s:]+(\d{6,12})/gi);
  for (const m of tgMatches) {
    const id = parseInt(m[1], 10);
    if (id !== BOT_ID && id > 10000000 && id < 9999999999) ids.add(id);
  }

  return ids;
}

async function streamFilter(filterText, allFoundIds) {
  console.log(`\n🔍 Searching logs with filter: "${filterText || '(ALL)'}"...`);
  let startTime = '2026-11-09T00:00:00Z';
  let endTime = '2026-11-16T23:59:59Z';
  let page = 0;
  let filterLogsCount = 0;

  while (true) {
    page++;
    try {
      const data = await fetchLogPage(filterText, startTime, endTime);
      const logs = data.logs || [];
      filterLogsCount += logs.length;

      for (const item of logs) {
        const found = extractUserIds(item.message || '');
        for (const id of found) {
          allFoundIds.add(id);
        }
      }

      console.log(`  [${filterText || 'all'} page ${page}] Read ${logs.length} logs (Total filter: ${filterLogsCount}) | Total unique IDs so far: ${allFoundIds.size}`);

      if (!data.hasMore || !data.nextStartTime || logs.length === 0) {
        break;
      }

      if (data.nextStartTime === startTime) {
        const nextDate = new Date(new Date(data.nextStartTime).getTime() + 1000);
        startTime = nextDate.toISOString();
      } else {
        startTime = data.nextStartTime;
      }

      await new Promise(r => setTimeout(r, 200));

      if (page >= 100) break; // 50,000 logs safety limit per filter
    } catch (err) {
      console.error(`Error in filter ${filterText}:`, err.message);
      break;
    }
  }
}

async function main() {
  console.log('🚀 [HashBee1 Log Streamer] Connecting to Supabase database...');
  const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });

  const allFoundIds = new Set();

  // Search across multiple targeted queries to catch every user
  const filters = ['user', 'ref=', 'GetChatMember', 'DepositService', 'UID'];
  for (const f of filters) {
    await streamFilter(f, allFoundIds);
  }

  console.log(`\n🎉 Extracted a total of ${allFoundIds.size} unique Telegram User IDs from HashBee1!`);
  console.log('💾 Inserting users into Supabase with active starter package...');

  let insertedCount = 0;
  for (const tgId of allFoundIds) {
    try {
      const res = await pool.query(`
        INSERT INTO users (
          telegram_id, username, first_name, bp, honey_balance, energy_kwh, gold_stash, friends_purse, created_at, updated_at
        ) VALUES (
          $1, $2, $3, 10, 0.50, 50000, 0, 0, NOW(), NOW()
        )
        ON CONFLICT (telegram_id) DO NOTHING
        RETURNING id;
      `, [tgId, 'user_' + tgId, 'Operative ' + String(tgId).slice(-4)]);

      if (res.rowCount > 0) {
        insertedCount++;
        const userId = res.rows[0].id;
        // Equip rookie safecracker
        await pool.query(`
          INSERT INTO user_crew (id, user_id, crew_type, name, count, daily_gold_rate, cost_usd, created_at, updated_at)
          VALUES (gen_random_uuid(), $1, 'lockpick_rookie', 'Lockpick Rookie', 1, 5000.0, 0.50, NOW(), NOW())
          ON CONFLICT (user_id, crew_type) DO NOTHING;
        `, [userId]);
      }
    } catch (e) {
      // ignore individual error
    }
  }

  const totalUsersRes = await pool.query('SELECT count(*) FROM users;');
  console.log(`\n✅ Successfully inserted ${insertedCount} NEW users into the database!`);
  console.log(`👥 Total Registered Users in Database is now: ${totalUsersRes.rows[0].count}`);

  await pool.end();
}

main().catch(console.error);
