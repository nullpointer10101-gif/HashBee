const https = require('https');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false },
});

function getJson(url) {
  return new Promise((res, rej) => {
    https
      .get(url, { headers: { 'User-Agent': 'HashBeeAudit/1.0' } }, (r) => {
        let d = '';
        r.on('data', (c) => (d += c));
        r.on('end', () => {
          try {
            res({ status: r.statusCode, data: JSON.parse(d) });
          } catch (e) {
            res({ status: r.statusCode, raw: d.slice(0, 300) });
          }
        });
      })
      .on('error', rej);
  });
}

(async () => {
  const ton = await getJson('https://tonapi.io/v2/accounts/UQDAqNQO65I06uJT4oxnfQPAQoE3qnMYYSeXtat_fF-JioNR/events?limit=40');
  console.log('=== TONAPI EVENTS === status:', ton.status);
  for (const ev of ton.data?.events || []) {
    for (const a of ev.actions || []) {
      if (a.type === 'TonTransfer' && a.TonTransfer) {
        const t = a.TonTransfer;
        console.log('TON', new Date(ev.timestamp * 1000).toISOString(), 'ev:', ev.event_id, 'amt:', t.amount / 1e9, 'from:', t.sender?.address, 'to:', t.recipient?.address, 'comment:', JSON.stringify(t.comment || ''));
      } else if (a.type === 'JettonTransfer' && a.JettonTransfer) {
        const j = a.JettonTransfer;
        const dec = j.jetton?.decimals ?? 9;
        console.log('JETTON', new Date(ev.timestamp * 1000).toISOString(), 'ev:', ev.event_id, j.jetton?.symbol, 'dec:', dec, 'amt:', Number(j.amount) / Math.pow(10, dec), 'from:', j.sender?.address, 'to:', j.recipient?.address || j.recipients_wallet, 'comment:', JSON.stringify(j.comment || ''));
      }
    }
  }

  const trx = await getJson('https://api.trongrid.io/v1/accounts/TKuKMQpQVbAfdwzbQm6zxGrfTRdC2ZixVe/transactions?only_to=true&limit=25');
  console.log('\n=== TRONGRID TRX === status:', trx.status, 'count:', (trx.data?.data || []).length);
  for (const t of trx.data?.data || []) {
    const val = t.raw_data?.contract?.[0]?.parameter?.value;
    console.log('TRX', new Date(t.block_timestamp).toISOString(), 'tx:', t.txID, 'ret:', t.ret?.[0]?.contractRet, 'amt:', (val?.amount || 0) / 1e6, 'from_hex:', val?.owner_address);
  }

  const trc20 = await getJson('https://api.trongrid.io/v1/accounts/TKuKMQpQVbAfdwzbQm6zxGrfTRdC2ZixVe/transactions/trc20?only_to=true&limit=25');
  console.log('\n=== TRONGRID TRC20 === status:', trc20.status, 'count:', (trc20.data?.data || []).length);
  for (const t of trc20.data?.data || []) {
    const dec = t.token_info?.decimals ?? 6;
    console.log('TRC20', new Date(t.block_timestamp).toISOString(), 'tx:', t.transaction_id, t.token_info?.symbol, 'amt:', Number(t.value) / Math.pow(10, dec), 'from:', t.from);
  }

  const db = await pool.query(
    `SELECT t.id, u.telegram_id, u.username, t.type, t.amount, t.currency, t.idempotency_key, t.description, t.created_at
     FROM transactions t
     JOIN users u ON u.id = t.user_id
     WHERE t.type IN ('deposit', 'deposit_balance', 'plan_purchase')
     ORDER BY t.created_at DESC
     LIMIT 30`
  );
  console.log('\n=== DB RECENT DEPOSITS ===');
  for (const r of db.rows) {
    console.log(r.created_at.toISOString(), r.telegram_id, r.username || '', r.type, r.amount, r.currency, 'key:', r.idempotency_key, r.description);
  }

  const wusers = await pool.query(
    `SELECT telegram_id, username, wallet_address, wallet_network, honey_balance, wallet_balance, updated_at
     FROM users
     WHERE (wallet_address IS NOT NULL AND wallet_address <> '') OR wallet_balance > 0
     ORDER BY updated_at DESC
     LIMIT 30`
  );
  console.log('\n=== DB USERS WITH WALLETS OR WALLET_BALANCE ===');
  for (const u of wusers.rows) {
    console.log(u.telegram_id, u.username || '', 'wallet:', u.wallet_address, 'net:', u.wallet_network, 'honey:', u.honey_balance, 'wallet_bal:', u.wallet_balance);
  }

  await pool.end();
})();
