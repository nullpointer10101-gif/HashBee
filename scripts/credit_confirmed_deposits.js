const { Pool } = require('pg');
const crypto = require('crypto');

const pool = new Pool({
  connectionString: 'postgresql://postgres.fniclcuywsrohisxgvcm:YoLOuZ5vrGUq3nrk@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false },
});

const confirmedDeposits = [
  {
    telegramId: '8676637819',
    eventId: '773487407c13ead96d675695f8779eb309702e34d827d4abb46c71e2aab356db',
    coin: 'GRAM',
    coinAmount: 1.3,
    usdAmount: 1.456, // 1.3 / 0.892857143
    bpGain: 1.3 * 520.0,
    senderRaw: '0:422ed218e151fe84a9fc33f8d9087a2aa45e8b0e5c7acc856caff9ab5eafc744',
    network: 'TON',
  },
  {
    telegramId: '8468695903',
    eventId: 'c61abe7e209e60a8ca404e79eeb9ca46f4b84a035f7a9457d1b629646c26eb26',
    coin: 'GRAM',
    coinAmount: 1.0,
    usdAmount: 1.12, // 1.0 / 0.892857143
    bpGain: 1.0 * 520.0,
    senderRaw: '0:3d7e2ba3374978df7ac378b0afbea188ec127fb5a189d6162694c1361ec53001',
    network: 'TON',
  },
];

async function run() {
  // 1. Create deposit_invoices & user_deposit_senders tables for bulletproof auto-crediting
  await pool.query(`
    CREATE TABLE IF NOT EXISTS deposit_invoices (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      telegram_id BIGINT NOT NULL,
      coin TEXT NOT NULL,
      expected_usd NUMERIC(18,4) NOT NULL DEFAULT 0,
      expected_coin NUMERIC(18,6) NOT NULL DEFAULT 0,
      memo TEXT NOT NULL DEFAULT '',
      sender_address TEXT NOT NULL DEFAULT '',
      tx_hash TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      credited_tx_id TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      credited_at TIMESTAMPTZ
    );
    CREATE INDEX IF NOT EXISTS idx_deposit_invoices_user_status ON deposit_invoices(user_id, status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_deposit_invoices_status_time ON deposit_invoices(status, created_at DESC);

    CREATE TABLE IF NOT EXISTS user_deposit_senders (
      address_norm TEXT PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      telegram_id BIGINT NOT NULL,
      network TEXT NOT NULL DEFAULT 'TON',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_user_deposit_senders_tg ON user_deposit_senders(telegram_id);
  `);

  // 2. Credit the 2 confirmed uncredited deposits idempotently
  for (const dep of confirmedDeposits) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const dup = await client.query('SELECT id FROM transactions WHERE idempotency_key = $1', [dep.eventId]);
      const userRes = await client.query('SELECT id, telegram_id, username, COALESCE(wallet_balance, 0) as wb, bp FROM users WHERE telegram_id = $1 FOR UPDATE', [dep.telegramId]);
      if (userRes.rows.length === 0) {
        console.log('User not found:', dep.telegramId);
        await client.query('ROLLBACK');
        continue;
      }
      const u = userRes.rows[0];
      // Always register sender wallet for automatic future matching
      await client.query(
        `INSERT INTO user_deposit_senders (address_norm, user_id, telegram_id, network)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (address_norm) DO UPDATE SET user_id = $2, telegram_id = $3`,
        [dep.senderRaw.toLowerCase(), u.id, u.telegram_id, dep.network]
      );

      if (dup.rows.length > 0) {
        console.log('Already credited:', dep.telegramId, dep.eventId);
        await client.query('COMMIT');
        continue;
      }

      const newWb = Number(u.wb) + dep.usdAmount;
      const newBp = Number(u.bp) + dep.bpGain;
      await client.query('UPDATE users SET wallet_balance = $1, bp = $2, updated_at = NOW() WHERE id = $3', [newWb, newBp, u.id]);

      const desc = `Blockchain deposit: +${dep.coinAmount.toFixed(4)} ${dep.coin} (+$${dep.usdAmount.toFixed(4)} External Wallet Funds & +${dep.bpGain.toFixed(2)} GHS)`;
      await client.query(
        `INSERT INTO transactions (id, user_id, type, amount, currency, idempotency_key, description, created_at)
         VALUES ($1, $2, 'deposit', $3, $4, $5, $6, NOW())`,
        [crypto.randomUUID(), u.id, dep.usdAmount, dep.coin, dep.eventId, desc]
      );

      await client.query('COMMIT');
      console.log(`✅ Credited ${dep.telegramId} (@${u.username || ''}): +${dep.coinAmount} ${dep.coin} (+$${dep.usdAmount.toFixed(4)} wallet_balance -> $${newWb.toFixed(4)})`);
    } catch (e) {
      await client.query('ROLLBACK');
      console.error('Error crediting:', dep.telegramId, e);
    } finally {
      client.release();
    }
  }

  await pool.end();
}

run().catch(console.error);
