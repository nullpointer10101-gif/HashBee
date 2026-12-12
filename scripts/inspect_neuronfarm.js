const fs = require('fs');

const data = JSON.parse(fs.readFileSync('D:\\antigravity\\NeuronFarm\\server\\data\\database.json', 'utf8'));

console.log('Keys in NeuronFarm database.json:', Object.keys(data));
if (data.users) {
  console.log(`Users count: ${Array.isArray(data.users) ? data.users.length : Object.keys(data.users).length}`);
  const sample = Array.isArray(data.users) ? data.users.slice(0, 5) : Object.values(data.users).slice(0, 5);
  console.log('Sample users:', JSON.stringify(sample, null, 2));
}

// Search for any telegram IDs
const text = JSON.stringify(data);
const matches = text.matchAll(/\b([1-8]\d{8,9})\b/g);
const ids = new Set();
for (const m of matches) {
  ids.add(parseInt(m[1], 10));
}
console.log(`Total distinct potential Telegram IDs in this file: ${ids.size}`);
