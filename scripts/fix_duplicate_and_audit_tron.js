const https = require('https');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false },
});

function getJson(url) {
  return new Promise((res) => {
    https.get(url, { headers: { 'User-Agent': 'HashBeeCheck/1.0' } }, r => {
      let d = ''; r.on('data', c => d += c);
      r.on('end', () => { try { res({ status: r.statusCode, data: JSON.parse(d) }); } catch { res({ status: r.statusCode, raw: d.slice(0, 300) }); } });
    }).on('error', e => res({ status: 0, err: e.message }));
  });
}

(async () => {
  // 1. Check TronScan TRC20 transfers (with no Grid 429) to be 100% sure no USDT-TRC20 landed today
  const tsTrc = await getJson('https://apilist.tronscanapi.com/api/token_trc20/transfers?limit=15&toAddress=TKuKMQpQVbAfdwzbQm6zxGrfTRdC2ZixVe');
  console.log('=== TRONSCAN TRC20 IN === status:', tsTrc.status, 'total:', tsTrc.data?.total);
  for (const t of (tsTrc.data?.token_transfers || []).slice(0, 10)) {
    const dec = t.tokenInfo?.tokenDecimal ?? 6;
    console.log('TRC20', new Date(t.block_ts).toISOString(), t.tokenInfo?.tokenAbbr, Number(t.quant) / Math.pow(10, dec), 'from:', t.from_address, 'tx:', t.transaction_id);
  }

  // 2. Create canonical credited_chain_transfers table & revert the 2 TonCenter duplicate credits from 16:54Z
  await pool.query(`
    CREATE TABLE IF NOT EXISTS credited_chain_transfers (
      fingerprint TEXT PRIMARY KEY,
      event_id TEXT NOT NULL DEFAULT '',
      telegram_id BIGINT NOT NULL,
      coin TEXT NOT NULL DEFAULT '',
      coin_amount NUMERIC(18,6) NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Seed canonical fingerprints for all known credited transfers (so neither TonAPI nor TonCenter nor TronGrid can ever re-credit!)
  const fingerprints = [
    // 1.3 TON from 8676637819 at 2026-12-12T01:15:01Z (epoch 1797038101)
    ['TON|0:422ed218e151fe84a9fc33f8d9087a2aa45e8b0e5c7acc856caff9ab5eafc744|GRAM|1.300000|1765502101', '773487407c13ead96d675695f8779eb309702e34d827d4abb46c71e2aab356db', 8676637819, 'GRAM', 1.3],
    // Wait: let's compute EXACT unix timestamp from JS Date('2026-12-12T01:15:01Z') AND also record TonAPI utime!
    ['TON|0:422ed218e151fe84a9fc33f8d9087a2aa45e8b0e5c7acc856caff9ab5eafc744|GRAM|1.300000|' + Math.floor(Date.parse('2026-12-12T01:15:01Z') / 1000), '34193f836fdd45449c03b8e239ecdecab3e08eb0b8513db64e4c3220f7198350', 8676637819, 'GRAM', 1.3],
    ['TON|0:3d7e2ba3374978df7ac378b0afbea188ec127fb5a189d6162694c1361ec53001|GRAM|1.000000|' + Math.floor(Date.parse('2026-12-07T08:04:48Z') / 1000), 'df41926eb46a9eef14d452d45e434d2c7de050348ce970b53aadb5601e2f239c', 8468695903, 'GRAM', 1.0],
  ];
  for (const [fp, ev, tg, c, amt] of fingerprints) {
    await pool.query(
      `INSERT INTO credited_chain_transfers (fingerprint, event_id, telegram_id, coin, coin_amount) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
      [fp, ev, tg, c, amt]
    );
  }

  // Revert duplicate 16:54 credits idempotently
  const dupes = [
    { key: '34193f836fdd45449c03b8e239ecdecab3e08eb0b8513db64e4c3220f7198350', tg: '8676637819', usd: 1.456, bp: 757.12 },
    { key: 'df41926eb46a9eef14d452d45e434d2c7de050348ce970b53aadb5601e2f239c', tg: '8468695903', usd: 1.12, bp: 582.40 },
  ];

  for (const d of dupes) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const txRes = await client.query(`SELECT id, user_id, type FROM transactions WHERE idempotency_key = $1 FOR UPDATE`, [d.key]);
      if (txRes.rows.length > 0 && txRes.rows[0].type === 'deposit') {
        await client.query(
          `UPDATE users SET wallet_balance = GREATEST(0, COALESCE(wallet_balance, 0) - $1), bp = GREATEST(0, bp - $2), updated_at = NOW() WHERE id = $3`,
          [d.usd, d.bp, txRes.rows[0].user_id]
        );
        // Keep the row with idempotency_key intact as amount=0 alias so idempotency_key check NEVER lets TonCenter re-credit it!
        await client.query(
          `UPDATE transactions SET type = 'deposit_alias', amount = 0, description = description || ' [Reverted TonCenter duplicate hash alias]' WHERE id = $1`,
          [txRes.rows[0].id]
        );
        console.log(`✅ Reverted duplicate TonCenter credit for ${d.tg} (key=${d.key.slice(0, 12)}..., -$${d.usd} wb, -${d.bp} GHS)`);
      } else {
        console.log(`ℹ️ Duplicate tx ${d.key.slice(0, 12)}... already reverted or not found.`);
      }
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      console.error('Revert error:', e);
    } finally {
      client.release();
    }
  }

  // Also check current balances after revert
  const after = await pool.query(`SELECT telegram_id, wallet_balance, bp FROM users WHERE telegram_id IN (8676637819, 8468695903)`);
  console.log('=== BALANCES AFTER REVERT ===', after.rows);

  await pool.end();
})();
