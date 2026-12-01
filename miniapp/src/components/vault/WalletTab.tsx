'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  CRYPTO_ASSETS,
  CryptoSymbol,
  WalletTransaction,
} from '@/lib/game-data';
import { CryptoCoinBadge } from './CyberSprites';
import { ClipboardPaste, CheckCircle2, AlertCircle, Zap, ArrowUpRight } from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';

interface WalletTabProps {
  mode: 'topup' | 'withdraw';
  onChangeMode: (m: 'topup' | 'withdraw') => void;
  usdBalance: number;
  withdrawableUsd: number;
  walletBalance: number;
  has5GramMiner: boolean;
  transactions: WalletTransaction[];
  savedWalletAddress?: string;
  savedWalletNetwork?: string;
  onGoToMarket?: () => void;
  onOpenInvoiceModal: (coin: CryptoSymbol, usdAmount: number, coinAmount: string) => void;
  onRequestWithdraw: (coin: CryptoSymbol, usdAmount: number, address: string) => void;
  onSaveWalletAddress?: (address: string, network: string) => void;
  onShowToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const QUICK_AMOUNTS = [5, 10, 25, 50];

export default function WalletTab({
  mode,
  onChangeMode,
  usdBalance,
  withdrawableUsd,
  walletBalance,
  has5GramMiner,
  transactions,
  savedWalletAddress,
  savedWalletNetwork,
  onGoToMarket,
  onOpenInvoiceModal,
  onRequestWithdraw,
  onSaveWalletAddress,
  onShowToast,
}: WalletTabProps) {
  const [selectedCoin, setSelectedCoin] = useState<CryptoSymbol>('GRAM');
  const [topupAmountStr, setTopupAmountStr] = useState<string>('1');
  const [withdrawAmountStr, setWithdrawAmountStr] = useState<string>('1');
  const [recipientAddress, setRecipientAddress] = useState<string>(
    savedWalletAddress || ''
  );

  const asset = CRYPTO_ASSETS[selectedCoin];

  const handleSelectCoin = (coin: CryptoSymbol) => {
    const coinSound =
      coin === 'GRAM' ? 'coin_gram' : coin === 'USDT' ? 'coin_usdt' : 'coin_trx';
    triggerHaptic(coinSound);
    setSelectedCoin(coin);
  };

  // Top-up calculations
  const parsedTopupUsd = Math.max(0, parseFloat(topupAmountStr) || 0);
  const topupCoinAmount = (parsedTopupUsd * asset.ratePerUsd).toFixed(4);

  // Withdraw calculations
  const parsedWithdrawUsd = Math.max(0, parseFloat(withdrawAmountStr) || 0);
  const withdrawCoinAmount = (parsedWithdrawUsd * asset.ratePerUsd).toFixed(4);

  // Address format validation per blockchain
  const trimmedAddress = recipientAddress.trim();
  const isAddressValid =
    selectedCoin === 'TRX'
      ? trimmedAddress.startsWith('T') && trimmedAddress.length === 34
      : (trimmedAddress.startsWith('UQ') || trimmedAddress.startsWith('EQ') || trimmedAddress.startsWith('0:')) &&
        trimmedAddress.length >= 24;

  const handlePasteAddress = async () => {
    triggerHaptic('copy');
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text && text.trim().length >= 10) {
          setRecipientAddress(text.trim());
          onShowToast('Wallet address pasted from clipboard', 'info');
          return;
        }
      }
    } catch {
      // Clipboard permission blocked
    }
    onShowToast(`Please type or paste your personal ${asset.network} address`, 'info');
  };

  const handleSaveWallet = () => {
    if (!isAddressValid) {
      triggerHaptic('error');
      onShowToast(
        selectedCoin === 'TRX'
          ? 'Invalid TRON address (must start with T, 34 chars)'
          : 'Invalid TON address (must start with UQ or EQ, 48 chars)',
        'error'
      );
      return;
    }
    triggerHaptic('success');
    if (onSaveWalletAddress) {
      onSaveWalletAddress(trimmedAddress, asset.network);
    }
    onShowToast(`Personal ${asset.network} wallet registered successfully!`, 'success');
  };

  const handleMaxWithdraw = () => {
    triggerHaptic('amount_pill');
    setWithdrawAmountStr(withdrawableUsd.toFixed(4));
  };

  const handleCreateInvoiceClick = () => {
    if (parsedTopupUsd < asset.minUsd) {
      triggerHaptic('error');
      onShowToast(`Minimum deposit is $${asset.minUsd.toFixed(2)} USD`, 'error');
      return;
    }
    triggerHaptic('recharge');
    onOpenInvoiceModal(selectedCoin, parsedTopupUsd, topupCoinAmount);
  };

  const handleWithdrawClick = () => {
    if (!isAddressValid) {
      triggerHaptic('error');
      onShowToast(`Invalid ${asset.network} address format (starts with ${asset.addressPrefix})`, 'error');
      return;
    }
    onRequestWithdraw(selectedCoin, parsedWithdrawUsd, trimmedAddress);
  };

  return (
    <div className="space-y-3.5 pb-6">
      {/* 1. Withdrawable Balance Hero Card */}
      <div className="rounded-2xl p-4 bg-gradient-to-br from-[#d97706] via-[#b45309] to-[#78350f] border border-[#fbbf24]/40 shadow-[0_8px_24px_rgba(245,158,11,0.18)]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#fef3c7]/90">
              IN-GAME CASHOUT BALANCE
            </div>
            <div
              className="text-3xl font-extrabold text-white mt-0.5 tabular-nums"
              style={{ fontFamily: 'var(--font-mono), monospace' }}
            >
              ${usdBalance.toFixed(4)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#fef3c7]/80">
              EXTERNAL WALLET
            </div>
            <div
              className="text-lg font-extrabold text-[#fef3c7] tabular-nums"
              style={{ fontFamily: 'var(--font-mono), monospace' }}
            >
              ${walletBalance.toFixed(2)}
            </div>
          </div>
        </div>
        <div
          className="text-xs font-semibold text-[#fef3c7]/90 mt-1.5 flex items-center justify-between gap-2 tabular-nums"
          style={{ fontFamily: 'var(--font-mono), monospace' }}
        >
          <span>Withdrawable: <span className="font-bold text-white">${withdrawableUsd.toFixed(4)}</span></span>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-black/25 text-white">
            {has5GramMiner ? '✅ 5+ GRAM Miner' : '🔒 Need 5+ GRAM Miner'}
          </span>
        </div>
      </div>

      {/* 2. Top Segmented Switcher: [ 📥 Top Up ] | [ 📤 Withdraw ] */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#13191b] border border-[#1e292d]">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('mode_topup');
            onChangeMode('topup');
          }}
          className={`min-h-[44px] rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
            mode === 'topup'
              ? 'bg-[#0a0d0e] text-[#fbbf24] border border-[#f59e0b]/40 shadow-sm'
              : 'text-[#94a3b8] hover:text-white'
          }`}
        >
          <span>📥 Top Up</span>
        </button>
        <button
          type="button"
          onClick={() => {
            triggerHaptic('mode_withdraw');
            onChangeMode('withdraw');
          }}
          className={`min-h-[44px] rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
            mode === 'withdraw'
              ? 'bg-[#0a0d0e] text-[#fbbf24] border border-[#f59e0b]/40 shadow-sm'
              : 'text-[#94a3b8] hover:text-white'
          }`}
        >
          <span>📤 Withdraw</span>
        </button>
      </div>

      {/* 3. Main Form Card */}
      <div className="rounded-2xl bg-[#13191b] border border-[#1e292d] p-4 space-y-4">
        {/* Coin Selector Pills */}
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[#94a3b8] mb-2">
            COIN
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(['GRAM', 'USDT', 'TRX'] as CryptoSymbol[]).map((sym) => {
              const item = CRYPTO_ASSETS[sym];
              const isSelected = selectedCoin === sym;
              return (
                <button
                  key={sym}
                  type="button"
                  onClick={() => handleSelectCoin(sym)}
                  className={`min-h-[52px] px-2.5 py-2 rounded-xl border flex items-center gap-2 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#0a0d0e] border-[#f59e0b] shadow-[0_0_12px_rgba(245,158,11,0.18)]'
                      : 'bg-[#0e1315] border-[#1e292d] hover:border-[#334155]'
                  }`}
                >
                  <CryptoCoinBadge symbol={sym} className="w-7 h-7 shrink-0" />
                  <div className="text-left min-w-0">
                    <div className="text-xs font-extrabold text-white leading-tight truncate">
                      {item.name}
                    </div>
                    <div className="text-[10px] font-semibold text-[#94a3b8] leading-tight">
                      {item.network}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {mode === 'topup' ? (
          <>
            {/* Top Up USD Input */}
            <div>
              <label
                htmlFor="topup-usd-input"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#94a3b8] mb-2"
              >
                AMOUNT (USD)
              </label>
              <div className="relative flex items-center rounded-xl bg-[#0a0d0e] border border-[#1e292d] focus-within:border-[#f59e0b] px-3.5 min-h-[50px]">
                <span
                  className="text-base font-bold text-[#94a3b8] mr-2"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                >
                  $
                </span>
                <input
                  id="topup-usd-input"
                  type="number"
                  min="1"
                  step="0.5"
                  value={topupAmountStr}
                  onChange={(e) => setTopupAmountStr(e.target.value)}
                  className="w-full bg-transparent text-white font-extrabold text-base focus:outline-none tabular-nums"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                />
              </div>

              {/* Quick-select pills: [$5] [$10] [$25] [$50] */}
              <div className="grid grid-cols-4 gap-2 mt-2.5">
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      triggerHaptic('amount_pill');
                      setTopupAmountStr(String(amt));
                    }}
                    className={`min-h-[38px] rounded-xl border text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                      Number(topupAmountStr) === amt
                        ? 'bg-[#f59e0b]/20 border-[#f59e0b] text-[#fbbf24]'
                        : 'bg-[#0a0d0e] border-[#1e292d] text-[#f1f5f9] hover:border-[#334155]'
                    }`}
                    style={{ fontFamily: 'var(--font-mono), monospace' }}
                  >
                    ${amt}
                  </button>
                ))}
              </div>
            </div>

            {/* Real-time Conversion Preview */}
            <div className="space-y-1 text-xs pt-1">
              <div className="text-[#cbd5e1]">
                You get:{' '}
                <span
                  className="font-extrabold text-white tabular-nums"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                >
                  ${parsedTopupUsd.toFixed(2)}
                </span>{' '}
                • You send:{' '}
                <span
                  className="font-extrabold text-[#fbbf24] tabular-nums"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                >
                  {topupCoinAmount} {selectedCoin}
                </span>
              </div>
              <div className="text-[#94a3b8]">Minimum ${asset.minUsd.toFixed(2)}</div>
            </div>

            {/* Primary CTA: ⚡ Create Invoice */}
            <motion.button
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={handleCreateInvoiceClick}
              className="w-full min-h-[52px] rounded-xl bg-gradient-to-r from-[#ea580c] via-[#f59e0b] to-[#fbbf24] hover:brightness-110 text-[#0a0d0e] font-extrabold text-sm shadow-[0_6px_18px_rgba(245,158,11,0.28)] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4 fill-current" />
              <span>Create Invoice</span>
            </motion.button>
          </>
        ) : (
          <>
            {/* Withdraw Recipient Address Input */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="withdraw-address-input"
                  className="text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]"
                >
                  YOUR {selectedCoin} ADDRESS ({asset.network})
                </label>
                <span
                  className={`text-[10px] font-semibold flex items-center gap-1 ${
                    isAddressValid ? 'text-[#10b981]' : 'text-[#ef4444]'
                  }`}
                >
                  {isAddressValid ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" /> Valid format
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3 h-3" /> Needs {asset.addressPrefix}...
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-[#0a0d0e] border border-[#1e292d] focus-within:border-[#f59e0b] p-1.5 pl-3 min-h-[50px]">
                <input
                  id="withdraw-address-input"
                  type="text"
                  value={recipientAddress}
                  onChange={(e) => setRecipientAddress(e.target.value)}
                  placeholder={`Enter ${selectedCoin} (${asset.network}) address...`}
                  className="w-full bg-transparent text-xs font-medium text-white focus:outline-none truncate"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                />
                <button
                  type="button"
                  onClick={handlePasteAddress}
                  title="Paste address"
                  className="min-h-[38px] px-3 rounded-lg bg-[#f59e0b]/15 hover:bg-[#f59e0b]/25 border border-[#f59e0b]/30 text-[#fbbf24] text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Paste</span>
                </button>
                {isAddressValid && recipientAddress !== savedWalletAddress && (
                  <button
                    type="button"
                    onClick={handleSaveWallet}
                    title="Register address to account"
                    className="min-h-[38px] px-3 rounded-lg bg-[#10b981]/20 hover:bg-[#10b981]/30 border border-[#10b981]/40 text-[#34d399] text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Save
                  </button>
                )}
              </div>
            </div>

            {/* Withdraw USD Amount Input with [MAX] Button */}
            <div>
              <label
                htmlFor="withdraw-usd-input"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#94a3b8] mb-2"
              >
                AMOUNT (USD)
              </label>
              <div className="flex items-center gap-2 rounded-xl bg-[#0a0d0e] border border-[#1e292d] focus-within:border-[#f59e0b] p-1.5 pl-3.5 min-h-[50px]">
                <span
                  className="text-base font-bold text-[#94a3b8]"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                >
                  $
                </span>
                <input
                  id="withdraw-usd-input"
                  type="number"
                  min="0.01"
                  step="0.1"
                  value={withdrawAmountStr}
                  onChange={(e) => setWithdrawAmountStr(e.target.value)}
                  className="w-full bg-transparent text-white font-extrabold text-base focus:outline-none tabular-nums"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                />
                <button
                  type="button"
                  onClick={handleMaxWithdraw}
                  className="min-h-[38px] px-3 rounded-lg bg-[#f59e0b]/15 hover:bg-[#f59e0b]/25 border border-[#f59e0b]/30 text-[#fbbf24] text-xs font-extrabold uppercase shrink-0 cursor-pointer"
                >
                  MAX
                </button>
              </div>
            </div>

            {/* Conversion Preview */}
            <div className="space-y-1 text-xs pt-0.5">
              <div className="text-[#cbd5e1]">
                You receive:{' '}
                <span
                  className="font-extrabold text-white tabular-nums"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                >
                  ≈ {withdrawCoinAmount} {selectedCoin}
                </span>
              </div>
              <div
                className="text-[#94a3b8] tabular-nums"
                style={{ fontFamily: 'var(--font-mono), monospace' }}
              >
                Min ${asset.minUsd.toFixed(2)} · Withdrawable: ${withdrawableUsd.toFixed(4)}
              </div>
            </div>

            {/* Primary CTA: 💸 Withdraw to Wallet */}
            <motion.button
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={handleWithdrawClick}
              className="w-full min-h-[52px] rounded-xl bg-gradient-to-r from-[#ea580c] via-[#f59e0b] to-[#fbbf24] hover:brightness-110 text-[#0a0d0e] font-extrabold text-sm shadow-[0_6px_18px_rgba(245,158,11,0.28)] flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
              <span>Withdraw to Wallet</span>
            </motion.button>
          </>
        )}
      </div>

      {/* 5+ GRAM Miner Gate Banner on Withdraw view */}
      {mode === 'withdraw' && !has5GramMiner && (
        <div className="rounded-2xl bg-[#1f1315] border border-[#ef4444]/40 p-3.5 space-y-2.5">
          <div className="text-xs font-extrabold text-[#fca5a5] flex items-center gap-1.5">
            <span>🔒</span>
            <span>5+ GRAM ($5.00+) Miner Required to Withdraw</span>
          </div>
          <p className="text-[11px] text-[#cbd5e1] leading-relaxed">
            You must buy &amp; hold at least <span className="text-white font-bold">1 Miner worth 5+ GRAM ($5.00+)</span> purchased using <span className="text-[#fbbf24] font-bold">External Wallet Funds</span> (in-game available funds cannot buy miners).
          </p>
          {onGoToMarket && (
            <button
              type="button"
              onClick={onGoToMarket}
              className="w-full min-h-[40px] rounded-xl bg-gradient-to-r from-[#d97706] to-[#f59e0b] text-[#0a0d0e] font-black text-xs uppercase tracking-wider cursor-pointer"
            >
              Buy 5+ GRAM Miner in Market ➔
            </button>
          )}
        </div>
      )}

      {/* Anti-fraud policy note on Withdraw view */}
      {mode === 'withdraw' && (
        <div className="px-2 text-center space-y-1.5 text-xs text-[#94a3b8] leading-relaxed">
          <p>
            All Miners must be purchased from External Wallet Funds (TON / USDT / TRX) — not in-game balance. Hold ≥ 1 Miner worth 5+ GRAM ($5+) to unlock withdrawals.
          </p>
          <p>
            Payments process automatically once qualified.
          </p>
        </div>
      )}

      {/* 24/7 VIP Direct Support Banner */}
      <a
        href="https://t.me/bonkcs99"
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => {
          e.preventDefault();
          if (typeof window !== 'undefined' && window.Telegram?.WebApp?.openTelegramLink) {
            window.Telegram.WebApp.openTelegramLink('https://t.me/bonkcs99');
          } else {
            window.open('https://t.me/bonkcs99', '_blank');
          }
        }}
        className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-gradient-to-r from-[#10b981]/15 to-[#06b6d4]/10 border border-[#10b981]/30 hover:border-[#10b981]/60 transition-all cursor-pointer group"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#10b981]/20 border border-[#10b981]/40 flex items-center justify-center text-lg">
            💬
          </div>
          <div className="text-left">
            <div className="text-xs font-black text-white flex items-center gap-1.5">
              24/7 VIP Support
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#10b981]/20 text-[#10b981] font-bold">ONLINE</span>
            </div>
            <div className="text-[11px] text-[#94a3b8]">1-Click Direct Chat with @bonkcs99</div>
          </div>
        </div>
        <div className="text-xs font-black text-[#10b981] group-hover:translate-x-0.5 transition-transform">
          Chat ➔
        </div>
      </a>

      {/* 4. Recent Transactions Table (History) */}
      <div className="rounded-2xl bg-[#13191b] border border-[#1e292d] p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-white">History</h3>

        <div className="divide-y divide-[#1e292d]">
          {transactions.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#64748b] font-medium">
              No transactions yet. Top up or withdraw to see activity here.
            </div>
          ) : (
            transactions.map((tx) => (
              <div
                key={tx.id}
                className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CryptoCoinBadge symbol={tx.coinSymbol} className="w-8 h-8 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white">{tx.type}</div>
                    <div
                      className="text-[11px] text-[#94a3b8] tabular-nums truncate"
                      style={{ fontFamily: 'var(--font-mono), monospace' }}
                    >
                      {tx.date} · {tx.coinAmount} {tx.coinSymbol}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`text-xs font-extrabold tabular-nums ${
                      tx.type === 'Top-up' ? 'text-white' : 'text-[#fbbf24]'
                    }`}
                    style={{ fontFamily: 'var(--font-mono), monospace' }}
                  >
                    {tx.type === 'Top-up' ? '+' : '-'}${tx.usdValue.toFixed(2)}
                  </div>
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-[#10b981]/15 text-[#10b981] text-[10px] font-bold">
                    {tx.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
