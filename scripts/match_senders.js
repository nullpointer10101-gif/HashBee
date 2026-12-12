const { Pool } = require('pg');
const crypto = require('crypto');

const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false },
});

function tonRawToNorm(addr) {
  if (!addr) return '';
  addr = addr.trim();
  if (addr.startsWith('0:') || addr.startsWith('-1:')) return addr.toLowerCase();
  const clean = addr.replace(/-/g, '+').replace(/_/g, '/');
  try {
    const buf = Buffer.from(clean, 'base64');
    if (buf.length >= 34) {
      const wc = buf.readInt8(1);
      const hex = buf.subarray(2, 34).toString('hex');
      return `${wc}:${hex}`.toLowerCase();
    }
  } catch {}
  return addr.toLowerCase();
}

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58CheckToHex(addr) {
  if (!addr || !addr.startsWith('T')) return addr;
  let num = 0n;
  for (const ch of addr) {
    const idx = B58.indexOf(ch);
    if (idx < 0) return addr;
    num = num * 58n + BigInt(idx);
  }
  let hex = num.toString(16);
  if (hex.length % 2) hex = '0' + hex;
  while (hex.length < 50) hex = '00' + hex;
  return hex.slice(0, 42).toLowerCase();
}

const incomingSenders = [
  { ev: '773487407c13ead96d675695f8779eb309702e34d827d4abb46c71e2aab356db', amt: '1.3 TON', date: '2026-12-12T01:15:01Z', from: '0:422ed218e151fe84a9fc33f8d9087a2aa45e8b0e5c7acc856caff9ab5eafc744' },
  { ev: 'c61abe7e209e60a8ca404e79eeb9ca46f4b84a035f7a9457d1b629646c26eb26', amt: '1 TON', date: '2026-12-07T08:04:48Z', from: '0:3d7e2ba3374978df7ac378b0afbea188ec127fb5a189d6162694c1361ec53001' },
  { ev: '53ad609c216cfd46475fddc5e08e3e8cb7de6c20709260afffef269195baa056', amt: '9.41 USDT', date: '2026-12-05T04:39:45Z', from: '0:449f302c17a30dbf9563e6ccc5fec152af307f7289df2635c76d8cee0fe57176' },
  { ev: '8c3048cbd1149c0c1496da7eacdd56ded3a6e46786a2ed04b880e16645174173', amt: '1.12 TON', date: '2026-12-04T08:00:06Z', from: '0:51e02344d1209dacb332f1c2b5253b3a2f1473bda164be46cf480394dd9139ec' },
  { ev: 'ff6e75a64b75330f0c1af6d22758e1de93c92a7e7d2e0962a8cb51b8cd93d3ef', amt: '3.5714 TON', date: '2026-12-03T10:19:45Z', from: '0:83f34a403dd0cdbdc4fbbaded0db8b63982183d503c799a4a0285a24009f2250' },
  { ev: '7258e3d9e7efd29d68c35f400cfff7c4c56db40b61c8eb13f141276815a66b4d', amt: '1 TON', date: '2026-12-03T07:56:49Z', from: '0:662e1e7913253251a57cb68a559db73232500aa76a2973f27920cd064073ba00' },
  { ev: 'f25cf5659f291e389a239cad71b1bfcee388048eb1adeb5a85fd005374e7eb4d', amt: '1.0437 USDT', date: '2026-12-02T00:53:04Z', from: '0:449f302c17a30dbf9563e6ccc5fec152af307f7289df2635c76d8cee0fe57176' },
  { ev: '1d9ff7bc543fd872df0a3471f4f3d605d82b4ddad26b6599b95d086eaffef6fa', amt: '2.5 USDT', date: '2026-11-28T06:46:34Z', from: '0:688c8065cf15256847987244ea162f855c573d7925faa64ac86d44d7725dc319' },
  { ev: 'a4d0ba781bf973c8a969c47d4d2e6de43ad25fa2c2d7cbeb2cca0371b24946aa', amt: '0.8929 TON', date: '2026-11-27T22:13:48Z', from: '0:579e17ed82812c2c5231907ee2ba5599a94126c5f3068f16f178d913a885ae9d' },
  { ev: 'fb0254266343a406dbe90174a83586e37d4b3de01380b14467cc0c3c7e37ddef', amt: '1 USDT', date: '2026-11-27T22:12:22Z', from: '0:579e17ed82812c2c5231907ee2ba5599a94126c5f3068f16f178d913a885ae9d' },
  { ev: '34d0253b6e47743b289c00e141bac8bff17d0716216acbf3ae0e8aae297d7224', amt: '1 USDT', date: '2026-11-27T22:11:11Z', from: '0:579e17ed82812c2c5231907ee2ba5599a94126c5f3068f16f178d913a885ae9d' },
  { ev: '00692b8ce59ee502983266a7010657c948164ccc7f5061d18f06af31cae50339', amt: '5.475247 TRX', date: '2026-11-15T22:52:18Z', from: '41e30dae178dae260ead6ccca27a7fc5eabfc6f937' },
];

(async () => {
  const map = new Map();
  const users = await pool.query(`SELECT id, telegram_id, username, wallet_address, wallet_balance, honey_balance FROM users WHERE wallet_address IS NOT NULL AND wallet_address <> ''`);
  for (const u of users.rows) {
    const nTon = tonRawToNorm(u.wallet_address);
    const nTrx = base58CheckToHex(u.wallet_address);
    map.set(nTon, u);
    map.set(nTrx, u);
  }
  const wds = await pool.query(`SELECT w.user_id, w.address, u.telegram_id, u.username, u.wallet_balance, u.honey_balance FROM withdrawals w JOIN users u ON u.id = w.user_id WHERE w.address IS NOT NULL`);
  for (const w of wds.rows) {
    const nTon = tonRawToNorm(w.address);
    const nTrx = base58CheckToHex(w.address);
    if (!map.has(nTon)) map.set(nTon, w);
    if (!map.has(nTrx)) map.set(nTrx, w);
  }

  for (const s of incomingSenders) {
    const txRes = await pool.query(`SELECT id, user_id, amount, currency FROM transactions WHERE idempotency_key = $1`, [s.ev]);
    const owner = map.get(s.from.toLowerCase());
    console.log(s.date, s.amt, 'credited_in_db:', txRes.rows.length > 0, 'owner:', owner ? `${owner.telegram_id} (@${owner.username}) wallet_bal=${owner.wallet_balance}` : 'UNKNOWN_SENDER', 'from:', s.from);
  }

  // Also check if any recent withdrawals exist
  const recW = await pool.query(`SELECT w.id, u.telegram_id, u.username, w.address, w.network, w.amount, w.status, w.created_at FROM withdrawals w JOIN users u ON u.id=w.user_id ORDER BY w.created_at DESC LIMIT 20`);
  console.log('\n=== RECENT WITHDRAWALS ===');
  console.log(recW.rows);

  // Check users created/updated recently with wallets or high activity
  const recentUsers = await pool.query(`SELECT telegram_id, username, first_name, wallet_address, wallet_balance, honey_balance, updated_at FROM users ORDER BY updated_at DESC LIMIT 25`);
  console.log('\n=== MOST RECENTLY UPDATED USERS ===');
  for (const u of recentUsers.rows) {
    console.log(u.updated_at.toISOString(), u.telegram_id, u.username || '', u.first_name || '', 'wallet:', u.wallet_address || '', 'wb:', u.wallet_balance, 'hb:', u.honey_balance);
  }

  await pool.end();
})();
