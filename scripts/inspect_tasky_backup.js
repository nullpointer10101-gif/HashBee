const fs = require('fs');
const readline = require('readline');

async function inspectBackup() {
  const filePath = 'D:\\antigravity\\Tasky\\backend\\backups\\tasky_db_backup_2026-09-22T17-13-11-378Z.json';
  console.log(`Inspecting ${filePath}...`);

  // Read first 2000 chars to see structure
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(4096);
  fs.readSync(fd, buf, 0, 4096, 0);
  fs.closeSync(fd);

  console.log('--- Head of backup file ---');
  console.log(buf.toString('utf8', 0, 2000));
}

inspectBackup().catch(console.error);
