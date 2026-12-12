const fs = require('fs');
const readline = require('readline');

async function extractAllIds() {
  const filePath = 'D:\\antigravity\\Tasky\\backend\\backups\\tasky_db_backup_2026-09-22T17-13-11-378Z.json';
  console.log(`Extracting telegram IDs from ${filePath} (97MB)...`);

  const fileStream = fs.createReadStream(filePath, { encoding: 'utf8' });
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  const ids = new Set();
  let lineCount = 0;

  for await (const line of rl) {
    lineCount++;
    // Match "telegram_id": "123456789" or "telegram_id": 123456789 or raw 9-10 digit numbers
    const matches = line.matchAll(/telegram_id["']?\s*:\s*["']?(\d{7,11})["']?/gi);
    for (const m of matches) {
      const id = parseInt(m[1], 10);
      if (id > 100000000 && id < 8999999999) {
        ids.add(id);
      }
    }

    if (lineCount % 100000 === 0) {
      console.log(`Processed ${lineCount} lines... Found ${ids.size} unique telegram IDs so far.`);
    }
  }

  console.log(`\n========================================`);
  console.log(`FINISHED: Processed ${lineCount} lines.`);
  console.log(`TOTAL UNIQUE TELEGRAM IDs FOUND: ${ids.size}`);
  console.log(`========================================`);

  fs.writeFileSync('tasky_backup_ids.json', JSON.stringify(Array.from(ids), null, 2));
  console.log('Saved to tasky_backup_ids.json');
}

extractAllIds().catch(console.error);
