const https = require('https');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false },
});

const RENDER_KEY = 'rnd_mNBPRoWdCxKYkZKBFWYUGtYOpufM';

function getJson(url, headers = {}) {
  return new Promise((res) => {
    https.get(url, { headers: { 'User-Agent': 'HashBeeCheck/1.0', ...headers } }, r => {
      let d = ''; r.on('data', c => d += c);
      r.on('end', () => { try { res({ status: r.statusCode, data: JSON.parse(d) }); } catch { res({ status: r.statusCode, raw: d.slice(0, 300) }); } });
    }).on('error', e => res({ status: 0, err: e.message }));
  });
}

(async () => {
  // 1. DB deposits & invoices & senders
  const depTx = await pool.query(`
    SELECT t.created_at, u.telegram_id, u.username, t.type, t.amount, t.currency, t.idempotency_key, t.description, u.wallet_balance, u.honey_balance
    FROM transactions t JOIN users u ON u.id=t.user_id
    WHERE t.type IN ('deposit', 'deposit_balance', 'plan_purchase') OR t.created_at >= '2026-12-13'
    ORDER BY t.created_at DESC
    LIMIT 40
  `);
  console.log('=== DB RECENT DEPOSITS / TODAY TX (top 40) ===');
  for (const r of depTx.rows) {
    if (r.type === 'deposit' || r.type === 'deposit_balance' || r.type === 'plan_purchase' || r.description.toLowerCase().includes('deposit')) {
      console.log(r.created_at.toISOString(), r.telegram_id, r.username || '', r.type, r.amount, r.currency, 'wb:', r.wallet_balance, 'hb:', r.honey_balance, r.idempotency_key, r.description);
    }
  }

  const inv = await pool.query(`SELECT * FROM deposit_invoices ORDER BY created_at DESC LIMIT 20`);
  console.log('\n=== DB DEPOSIT INVOICES === count:', inv.rows.length);
  for (const r of inv.rows) console.log(r.created_at.toISOString(), r.telegram_id, r.coin, r.expected_usd, r.expected_coin, 'status:', r.status, 'tx:', r.credited_tx_id);

  // 2. Live TonCenter v2 & v3 + TonAPI
  const tcV2 = await getJson('https://toncenter.com/api/v2/getTransactions?address=UQDAqNQO65I06uJT4oxnfQPAQoE3qnMYYSeXtat_fF-JioNR&limit=20');
  console.log('\n=== TONCENTER V2 RECENT === status:', tcV2.status);
  for (const tx of (tcV2.data?.result || []).slice(0, 15)) {
    const im = tx.in_msg;
    if (im && im.source) {
      const hashHex = Buffer.from(tx.transaction_id.hash, 'base64').toString('hex');
      console.log('TON_IN', new Date(tx.utime * 1000).toISOString(), 'amt:', Number(im.value) / 1e9, 'from:', im.source, 'msg:', JSON.stringify(im.message || ''), 'hash:', hashHex);
    }
  }

  const tcV3 = await getJson('https://toncenter.com/api/v3/jetton/transfers?owner_address=UQDAqNQO65I06uJT4oxnfQPAQoE3qnMYYSeXtat_fF-JioNR&direction=in&limit=15');
  console.log('\n=== TONCENTER V3 JETTON RECENT === status:', tcV3.status);
  for (const j of (tcV3.data?.jetton_transfers || []).slice(0, 10)) {
    const hashHex = Buffer.from(j.transaction_hash, 'base64').toString('hex');
    console.log('JETTON_IN', new Date(j.transaction_now * 1000).toISOString(), 'master:', j.jetton_master, 'rawAmt:', j.amount, 'from:', j.source, 'aborted:', j.transaction_aborted, 'hash:', hashHex);
  }

  // 3. Live TronGrid TRX + TRC20
  const trx = await getJson('https://api.trongrid.io/v1/accounts/TKuKMQpQVbAfdwzbQm6zxGrfTRdC2ZixVe/transactions?only_to=true&limit=15');
  console.log('\n=== TRONGRID TRX === status:', trx.status, 'count:', (trx.data?.data || []).length);
  for (const t of (trx.data?.data || [])) {
    const v = t.raw_data?.contract?.[0]?.parameter?.value;
    console.log('TRX_IN', new Date(t.block_timestamp).toISOString(), 'amt:', (v?.amount || 0) / 1e6, 'ret:', t.ret?.[0]?.contractRet, 'from:', v?.owner_address, 'tx:', t.txID);
  }
  const trc = await getJson('https://api.trongrid.io/v1/accounts/TKuKMQpQVbAfdwzbQm6zxGrfTRdC2ZixVe/transactions/trc20?only_to=true&limit=15');
  console.log('\n=== TRONGRID TRC20 === status:', trc.status, 'count:', (trc.data?.data || []).length);
  for (const t of (trc.data?.data || [])) {
    const dec = t.token_info?.decimals ?? 6;
    console.log('TRC20_IN', new Date(t.block_timestamp).toISOString(), t.token_info?.symbol, 'amt:', Number(t.value) / Math.pow(10, dec), 'from:', t.from, 'tx:', t.transaction_id);
  }

  // 4. Render logs last 3 hours for DepositService / check-deposit / deposit-invoice / SendDeposit
  const logs = await getJson('https://api.render.com/v1/logs?ownerId=tea-d6336tvgi27c739e0p90&resource=srv-dauha0ugekts73efbshg&limit=100', {
    Authorization: 'Bearer ' + RENDER_KEY, Accept: 'application/json'
  });
  console.log('\n=== RENDER LOGS (Deposit / check-deposit / invoice) === total:', (logs.data?.logs || []).length);
  for (const l of (logs.data?.logs || [])) {
    const m = l.message || '';
    if (m.includes('Deposit') || m.includes('check-deposit') || m.includes('deposit-invoice') || m.includes('500') || m.includes('ERROR')) {
      console.log(l.timestamp, m);
    }
  }

  await pool.end();
})();
