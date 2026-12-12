const fs = require('fs');
const readline = require('readline');

async function scanBackup(filePath, idSet) {
  if (!fs.existsSync(filePath)) return;
  console.log(`Scanning ${filePath}...`);
  const fileStream = fs.createReadStream(filePath, { encoding: 'utf8' });
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  for await (const line of rl) {
    const matches = line.matchAll(/telegram_id["']?\s*:\s*["']?(\d{7,11})["']?/gi);
    for (const m of matches) {
      const id = parseInt(m[1], 10);
      if (id > 100000000 && id < 8999999999) {
        idSet.add(id);
      }
    }
  }
}

async function main() {
  const allIds = new Set();

  await scanBackup('D:\\antigravity\\Tasky\\backend\\backups\\tasky_db_backup_2026-09-22T16-08-34-167Z.json', allIds);
  console.log(`After backup 1: ${allIds.size} unique IDs`);

  await scanBackup('D:\\antigravity\\Tasky\\backend\\backups\\tasky_db_backup_2026-09-22T17-13-11-378Z.json', allIds);
  console.log(`After backup 2: ${allIds.size} unique IDs`);

  // Check top30 audit result
  await scanBackup('D:\\antigravity\\Tasky\\backend\\top30_audit_result.json', allIds);

  // Check discovered_tg_ids from Render logs
  if (fs.existsSync('discovered_tg_ids.json')) {
    const renderIds = JSON.parse(fs.readFileSync('discovered_tg_ids.json', 'utf8'));
    renderIds.forEach(id => allIds.add(id));
  }
  console.log(`After Render logs: ${allIds.size} unique IDs`);

  // Check mtproto_found_ids
  if (fs.existsSync('D:\\antigravity\\telegram-scraper\\mtproto_found_ids.json')) {
    const mtIds = JSON.parse(fs.readFileSync('D:\\antigravity\\telegram-scraper\\mtproto_found_ids.json', 'utf8'));
    mtIds.forEach(id => allIds.add(id));
  }
  console.log(`After MTProto: ${allIds.size} unique IDs`);

  // Save merged master recovery list
  const masterList = Array.from(allIds);
  fs.writeFileSync('MASTER_RECOVERED_TELEGRAM_IDS.json', JSON.stringify(masterList, null, 2));
  console.log(`\n🎉 MASTER RECOVERED TELEGRAM IDs: ${masterList.length}`);
}

main().catch(console.error);
