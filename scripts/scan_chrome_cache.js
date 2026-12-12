// Scan Chrome cache files for hashbee API responses containing telegram_ids
const fs = require('fs');
const path = require('path');

const CACHE_DIR = 'C:\\Users\\aleem\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Cache\\Cache_Data';
const PATTERNS = [
  /telegram_id["']?\s*[:\s]+(\d{8,12})/gi,
  /"telegram_id"\s*:\s*(\d{8,12})/gi,
  /\btelegram_id=(\d{8,12})\b/gi,
  /"id"\s*:\s*(\d{8,12})/gi,
];

const found = new Set();
let filesScanned = 0;
let filesWithHits = 0;

const files = fs.readdirSync(CACHE_DIR);
console.log(`Scanning ${files.length} cache files...`);

for (const f of files) {
  const fpath = path.join(CACHE_DIR, f);
  try {
    const stat = fs.statSync(fpath);
    if (stat.size < 100 || stat.size > 50 * 1024 * 1024) continue; // skip tiny/huge
    
    const buf = fs.readFileSync(fpath);
    const text = buf.toString('utf8', 0, Math.min(buf.length, 2 * 1024 * 1024)); // read first 2MB
    
    // Only process files that mention hashbee or render or admin or users
    const lower = text.toLowerCase();
    if (!lower.includes('hashbee') && !lower.includes('onrender') && !lower.includes('telegram_id') && !lower.includes('miniapp-five')) continue;
    
    filesWithHits++;
    console.log(`HIT: ${f} (${stat.size} bytes) - contains relevant data`);
    
    // Extract telegram IDs
    for (const pat of PATTERNS) {
      const matches = text.matchAll(pat);
      for (const m of matches) {
        const id = parseInt(m[1]);
        if (id > 100000000 && id < 9999999999) {
          found.add(id);
        }
      }
    }
    
    // Also try raw 9-10 digit number extraction near "telegram" keywords
    const telegramSection = text.match(/.{0,200}telegram.{0,200}/gi) || [];
    for (const section of telegramSection) {
      const nums = section.matchAll(/\b(\d{9,10})\b/g);
      for (const n of nums) {
        const id = parseInt(n[1]);
        if (id > 100000000 && id < 8999999999) found.add(id);
      }
    }
    
    filesScanned++;
  } catch (e) {
    // skip unreadable files
  }
}

console.log(`\nScanned ${filesScanned} files with relevant content, ${filesWithHits} hits`);
console.log(`Found ${found.size} potential Telegram IDs in Chrome cache`);
console.log(Array.from(found));

fs.writeFileSync('chrome_cache_ids.json', JSON.stringify(Array.from(found), null, 2));
