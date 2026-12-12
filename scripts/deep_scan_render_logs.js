const https = require('https');
const fs = require('fs');
const { Pool } = require('pg');

const DATABASE_URL = 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres';
const BOT_ID = 8883872480;

const SERVICES = [
  {
    name: 'HashBee1',
    key: 'rnd_mNBPRoWdCxKYkZKBFWYUGtYOpufM',
    ownerId: 'tea-dauh929srm7s73c8r4vg',
    serviceId: 'srv-dauha0ugekts73efbshg'
  },
  {
    name: 'HashBee2',
    key: 'rnd_DYpISzj9r6dEEZVGA1gWtQ2inse2',
    ownerId: 'tea-d9u950jncjis73apnug0',
    serviceId: 'srv-db8cj7m7bikc73bbjb0g'
  }
];

function fetchRawLogs(service, endTime) {
  return new Promise((resolve) => {
    let url = `https://api.render.com/v1/logs?ownerId=${service.ownerId}&resource=${service.serviceId}&limit=500&direction=backward`;
    if (endTime) {
      url += `&endTime=${encodeURIComponent(endTime)}`;
    }
    https.get(url, {
      headers: { 'Authorization': `Bearer ${service.key}`, 'Accept': 'application/json' }
    }, res => {
      let b = '';
      res.on('data', d => b += d);
      res.on('end', () => {
        try {
          const json = JSON.parse(b);
          resolve(json);
        } catch (e) {
          console.error(`Error parsing logs: ${e.message}`);
          resolve(null);
        }
      });
    }).on('error', err => {
      console.error(`HTTP error: ${err.message}`);
      resolve(null);
    });
  });
}

function extractAllPotentialTelegramIDs(text, foundSet) {
  if (!text) return;
  // Match any 8 to 10 digit number
  // Real Telegram IDs are currently 8 to 10 digits (e.g. 100000000 to 8999999999)
  const matches = text.matchAll(/\b([1-8]\d{8,9})\b/g);
  for (const m of matches) {
    const num = parseInt(m[1], 10);
    if (num !== BOT_ID && num >= 100000000 && num <= 8999999999) {
      // Exclude obvious timestamps (timestamps starting with 179... or 172... are Unix timestamps in ms/s)
      // Unix timestamp in seconds: 1731... (Nov 2024), 176... (2025), etc.
      // Wait, 1794... is year 2026! Let's check:
      // Date.now() / 1000 is ~ 1794... (since user system year is 2026)
      // Let's filter out numbers between 1790000000 and 1800000000 if they match timestamps
      if (num >= 1790000000 && num <= 1800000000) {
        // Could be a timestamp, check context
        continue;
      }
      foundSet.add(num);
    }
  }
}

async function scanService(service) {
  console.log(`\n=== Scanning ${service.name} (${service.serviceId}) ===`);
  const foundSet = new Set();
  let cursor = null;
  let page = 0;
  let totalLines = 0;

  while (page < 200) { // Up to 100,000 log lines
    page++;
    const res = await fetchRawLogs(service, cursor);
    if (!res || !res.logs || res.logs.length === 0) {
      console.log(`Page ${page}: No more logs.`);
      break;
    }

    totalLines += res.logs.length;
    for (const entry of res.logs) {
      extractAllPotentialTelegramIDs(entry.message, foundSet);
    }

    console.log(`Page ${page}: Fetched ${res.logs.length} lines (total lines: ${totalLines}, distinct IDs found: ${foundSet.size}). Oldest timestamp: ${res.logs[res.logs.length - 1].timestamp}`);
    
    if (!res.hasMore || !res.nextEndTime) {
      console.log(`Reached end of log stream for ${service.name}`);
      break;
    }

    if (cursor === res.nextEndTime) {
      console.log(`Cursor didn't advance, stopping.`);
      break;
    }

    cursor = res.nextEndTime;
    // Small sleep to avoid rate limiting
    await new Promise(r => setTimeout(r, 200));
  }

  console.log(`Finished ${service.name}: Found ${foundSet.size} potential IDs across ${totalLines} log lines.`);
  return Array.from(foundSet);
}

async function main() {
  const allFound = new Set();
  for (const s of SERVICES) {
    const ids = await scanService(s);
    ids.forEach(id => allFound.add(id));
  }

  console.log(`\n========================================`);
  console.log(`TOTAL UNIQUE POTENTIAL TELEGRAM IDs DISCOVERED: ${allFound.size}`);
  console.log(`========================================`);

  fs.writeFileSync('discovered_tg_ids.json', JSON.stringify(Array.from(allFound), null, 2));
  console.log('Saved to discovered_tg_ids.json');

  // Check how many are already in Supabase
  const pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });
  const existing = await pool.query('SELECT telegram_id FROM users');
  const existingSet = new Set(existing.rows.map(r => Number(r.telegram_id)));
  console.log(`Already in Supabase: ${existingSet.size}`);

  const newIDs = Array.from(allFound).filter(id => !existingSet.has(id));
  console.log(`NEW IDs to insert: ${newIDs.length}`);

  if (newIDs.length > 0) {
    console.log(`Inserting ${newIDs.length} newly discovered users into Supabase...`);
    let inserted = 0;
    for (const tid of newIDs) {
      try {
        const uRes = await pool.query(`
          INSERT INTO users (
            id, telegram_id, username, first_name, language,
            role, status, bp, honey_balance, energy_kwh, gold_stash, created_at, updated_at
          ) VALUES (
            gen_random_uuid(), $1, $2, $3, 'en',
            'user', 'active', 10, 0.50, 50000, 0, NOW(), NOW()
          ) ON CONFLICT (telegram_id) DO NOTHING
          RETURNING id;
        `, [tid, `recovered_${tid}`, `Operative_${tid.toString().slice(-4)}`]);

        if (uRes.rowCount > 0) {
          const uid = uRes.rows[0].id;
          await pool.query(`
            INSERT INTO user_crew (id, user_id, crew_type, name, count, daily_gold_rate, cost_usd, created_at, updated_at)
            VALUES (gen_random_uuid(), $1, 'safecracker_1', 'Lockpick Rookie', 1, 10000, 0.00, NOW(), NOW())
            ON CONFLICT DO NOTHING;
          `, [uid]);
          inserted++;
        }
      } catch (err) {
        // ignore
      }
    }
    console.log(`Successfully inserted ${inserted} new users!`);
  }

  const finalCount = await pool.query('SELECT count(*) FROM users');
  console.log(`Final total users in database: ${finalCount.rows[0].count}`);
  await pool.end();
}

main().catch(console.error);
