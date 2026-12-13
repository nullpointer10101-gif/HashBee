'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { CryptoSymbol, CRYPTO_ASSETS } from '@/lib/game-data';
import { CryptoCoinBadge } from './CyberSprites';
import { X, Copy, Check, ShieldCheck, AlertTriangle, Wallet, Zap, PlayCircle, Sparkles } from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';

interface InvoiceModalProps {
  isOpen: boolean;
  coin: CryptoSymbol;
  usdAmount: number;
  coinAmount: string;
  memo?: string;
  onClose: () => void;
  onVerifyPayment: (
    coin: CryptoSymbol,
    usdAmount: number,
    coinAmount: string,
    proofInput?: string
  ) => Promise<{ verified: boolean; message?: string }>;
}

export function InvoiceModal({
  isOpen,
  coin,
  usdAmount,
  coinAmount,
  memo,
  onClose,
  onVerifyPayment,
}: InvoiceModalProps) {
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [copiedMemo, setCopiedMemo] = useState(false);
  const [proofInput, setProofInput] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);
  const verifyBusyRef = useRef(false);

  const asset = CRYPTO_ASSETS[coin];
  const vaultDepositAddress = asset.depositAddress;

  // Background auto-poll while Invoice Modal is open so deposits credit automatically
  useEffect(() => {
    if (!isOpen) return;
    const poll = async () => {
      if (verifyBusyRef.current) return;
      verifyBusyRef.current = true;
      try {
        const res = await onVerifyPayment(coin, usdAmount, coinAmount, proofInput);
        if (res && res.verified) {
          setStatusMessage({
            type: 'success',
            text: res.message || 'Payment confirmed automatically! Wallet Funds credited.',
          });
          setTimeout(() => {
            onClose();
            setStatusMessage(null);
            setProofInput('');
          }, 1600);
        }
      } catch {
        // silent background poll
      } finally {
        verifyBusyRef.current = false;
      }
    };
    const timer = setInterval(poll, 10000);
    return () => clearInterval(timer);
  }, [isOpen, coin, usdAmount, coinAmount, proofInput, onVerifyPayment, onClose]);

  const handleCopy = async () => {
    triggerHaptic('copy');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(vaultDepositAddress);
      }
    } catch {
      // ignore
    }
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 1800);
  };

  const handleCopyMemo = async () => {
    if (!memo) return;
    triggerHaptic('copy');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(memo);
      }
    } catch {
      // ignore
    }
    setCopiedMemo(true);
    setTimeout(() => setCopiedMemo(false), 1800);
  };

  const handleConfirmClick = async () => {
    setIsVerifying(true);
    setStatusMessage(null);
    triggerHaptic('drill');

    try {
      const res = await onVerifyPayment(coin, usdAmount, coinAmount, proofInput);
      if (res && res.verified) {
        setStatusMessage({
          type: 'success',
          text: res.message || 'Payment confirmed! Balance credited.',
        });
        setTimeout(() => {
          onClose();
          setStatusMessage(null);
          setProofInput('');
        }, 1600);
      } else {
        setStatusMessage({
          type: 'error',
          text:
            res?.message ||
            'Payment not detected yet. Auto-checking automatically or paste your sender wallet / TX hash below.',
        });
      }
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Payment not detected. Please complete your payment and try again.',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3">
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.96 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="w-full max-w-[400px] rounded-3xl bg-[#13191b] border border-[#26353a] p-5 shadow-2xl space-y-4"
          >
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <CryptoCoinBadge symbol={coin} className="w-8 h-8" />
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    {asset.name} Deposit Invoice
                  </h3>
                  <p className="text-[11px] text-[#94a3b8]">
                    Network: {asset.network} Mainnet · Expires in 14:59
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('modal_close');
                  onClose();
                }}
                aria-label="Close modal"
                className="w-9 h-9 rounded-xl bg-[#0a0d0e] border border-[#1e292d] flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* QR Code Visual & Amount Summary */}
            <div className="rounded-2xl bg-[#0a0d0e] border border-[#1e292d] p-4 flex flex-col items-center text-center space-y-3">
              {/* Real Scannable Blockchain QR Code */}
              <div className="w-36 h-36 rounded-2xl bg-white p-2.5 flex items-center justify-center shadow-md">
                <QRCodeSVG
                  value={vaultDepositAddress}
                  size={128}
                  level="M"
                  includeMargin={false}
                />
              </div>

              <div>
                <div className="text-xs text-[#94a3b8]">Send exact amount:</div>
                <div
                  className="text-xl font-extrabold text-[#fbbf24] mt-0.5 tabular-nums"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                >
                  {coinAmount} {coin}
                </div>
                <div
                  className="text-xs font-semibold text-[#10b981] tabular-nums"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                >
                  Credits: +${usdAmount.toFixed(2)} USD
                </div>
              </div>
            </div>

            {/* Deposit Address Copy Box */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                VAULT ESCROW ADDRESS ({asset.network})
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-[#0a0d0e] border border-[#1e292d] p-2 pl-3">
                <span
                  className="text-xs text-[#e2e8f0] truncate flex-1"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                >
                  {vaultDepositAddress}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#1e292d] hover:bg-[#2d3d43] text-xs font-bold text-[#fbbf24] flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedAddr ? <Check className="w-3.5 h-3.5 text-[#10b981]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedAddr ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Optional Memo / Comment & Sender Proof Input */}
            <div className="space-y-2">
              {memo && coin !== 'TRX' && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0a0d0e] border border-[#1e292d] px-3 py-1.5">
                  <div className="text-[11px] text-[#94a3b8]">
                    Memo (optional): <span className="font-bold text-[#fbbf24]" style={{ fontFamily: 'var(--font-mono), monospace' }}>{memo}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyMemo}
                    className="px-2 py-1 rounded-md bg-[#1e292d] hover:bg-[#2d3d43] text-[10px] font-bold text-[#fbbf24] cursor-pointer"
                  >
                    {copiedMemo ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}
              <input
                type="text"
                value={proofInput}
                onChange={(e) => setProofInput(e.target.value)}
                placeholder="Optional: Paste your Sender Address or TX Hash"
                className="w-full min-h-[38px] rounded-xl bg-[#0a0d0e] border border-[#1e292d] focus:border-[#f59e0b] px-3 text-[11px] text-white placeholder:text-[#64748b] focus:outline-none"
                style={{ fontFamily: 'var(--font-mono), monospace' }}
              />
            </div>

            {/* On-Chain Verification Feedback Banner */}
            {statusMessage && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-3 rounded-xl border text-xs font-semibold leading-relaxed text-center ${
                  statusMessage.type === 'error'
                    ? 'bg-rose-950/60 border-rose-800 text-rose-200'
                    : 'bg-emerald-950/60 border-emerald-800 text-emerald-200'
                }`}
              >
                {statusMessage.text}
              </motion.div>
            )}

            {/* Action Buttons */}
            <div className="space-y-2 pt-1">
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                disabled={isVerifying}
                onClick={handleConfirmClick}
                className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:brightness-110 disabled:opacity-50 text-white font-extrabold text-sm shadow-[0_6px_18px_rgba(16,185,129,0.3)] flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                {isVerifying ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Verifying On-Chain...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Confirm Payment (+${usdAmount.toFixed(2)} USD)</span>
                  </>
                )}
              </motion.button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('modal_close');
                  setStatusMessage(null);
                  onClose();
                }}
                className="w-full min-h-[42px] rounded-xl bg-[#0a0d0e] border border-[#1e292d] text-xs font-bold text-[#94a3b8] hover:text-white cursor-pointer"
              >
                Cancel Invoice
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

interface InsufficientBalanceModalProps {
  isOpen: boolean;
  itemName: string;
  requiredUsd: number;
  currentUsd: number;
  title?: string;
  subtitle?: string;
  balanceLabel?: string;
  ctaLabel?: string;
  onClose: () => void;
  onGoToDeposit: () => void;
}

export function InsufficientBalanceModal({
  isOpen,
  itemName,
  requiredUsd,
  currentUsd,
  title,
  subtitle,
  balanceLabel,
  ctaLabel,
  onClose,
  onGoToDeposit,
}: InsufficientBalanceModalProps) {
  const shortfall = Math.max(0, requiredUsd - currentUsd);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3">
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.96 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="w-full max-w-[390px] rounded-3xl bg-[#13191b] border border-[#ef4444]/40 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#ef4444]/15 border border-[#ef4444]/40 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-[#ef4444]" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    {title || 'Not Enough Balance'}
                  </h3>
                  <p className="text-xs text-[#94a3b8]">
                    {subtitle || (
                      <>
                        Cannot unlock <span className="text-white font-semibold">{itemName}</span>
                      </>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('modal_close');
                  onClose();
                }}
                aria-label="Close modal"
                className="w-8 h-8 rounded-xl bg-[#0a0d0e] border border-[#1e292d] flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#0a0d0e] border border-[#1e292d] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#94a3b8]">Required Price:</span>
                <span
                  className="font-extrabold text-white tabular-nums"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                >
                  ${requiredUsd.toFixed(2)} USD
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#94a3b8]">{balanceLabel || 'Your Vault Balance:'}</span>
                <span
                  className="font-extrabold text-[#fbbf24] tabular-nums"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                >
                  ${currentUsd.toFixed(4)} USD
                </span>
              </div>
              <div className="border-t border-[#1e292d] pt-2 flex items-center justify-between">
                <span className="text-[#ef4444] font-semibold">Missing Amount:</span>
                <span
                  className="font-extrabold text-[#ef4444] tabular-nums"
                  style={{ fontFamily: 'var(--font-mono), monospace' }}
                >
                  ${shortfall.toFixed(4)} USD
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => {
                  triggerHaptic('mode_topup');
                  onGoToDeposit();
                }}
                className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#ea580c] via-[#f59e0b] to-[#fbbf24] text-[#0a0d0e] font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(245,158,11,0.28)] cursor-pointer"
              >
                <Wallet className="w-4 h-4 stroke-[2.5]" />
                <span>{ctaLabel || 'Top Up Wallet (TON / USDT / TRX)'}</span>
              </motion.button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('modal_close');
                  onClose();
                }}
                className="w-full min-h-[40px] rounded-xl bg-[#0a0d0e] border border-[#1e292d] text-xs font-bold text-[#94a3b8] hover:text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

interface WithdrawRequirementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGoToMarket: () => void;
  onGoToWatchAds?: () => void;
}

function getLocalAdStreakDays(): number {
  try {
    if (typeof window === 'undefined') return 0;
    const raw = localStorage.getItem('hb_ad_streak_days');
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(10, Math.floor(n));
  } catch {
    return 0;
  }
}

export function WithdrawRequirementModal({
  isOpen,
  onClose,
  onGoToMarket,
  onGoToWatchAds,
}: WithdrawRequirementModalProps) {
  const streakDays = isOpen ? getLocalAdStreakDays() : 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 16 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="withdraw-alert-title"
            className="w-full max-w-[380px] rounded-3xl bg-[#13191b] border border-[#f59e0b]/50 p-5 shadow-2xl space-y-3.5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#f59e0b]/15 border border-[#f59e0b]/40 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-[#fbbf24]" />
                </div>
                <div>
                  <h3 id="withdraw-alert-title" className="text-base font-extrabold text-white">
                    Unlock Withdrawals
                  </h3>
                  <p className="text-xs font-semibold text-[#fbbf24]">
                    Choose 1 of 2 Options to Cash Out
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('modal_close');
                  onClose();
                }}
                aria-label="Close alert"
                className="w-8 h-8 rounded-xl bg-[#0a0d0e] border border-[#1e292d] flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Option 1: Purchase $5+ Miner */}
            <div className="rounded-2xl bg-[#0a0d0e] border border-[#f59e0b]/40 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#f59e0b]/20 border border-[#f59e0b]/40 text-[10px] font-black uppercase tracking-wider text-[#fbbf24]">
                  <Zap className="w-3 h-3 fill-current" />
                  Option 1 · Instant Unlock
                </span>
                <span className="text-[11px] font-bold text-[#34d399]">5+ GRAM ($5+)</span>
              </div>
              <p className="text-xs text-[#e2e8f0] leading-relaxed">
                Purchase &amp; hold any <span className="font-bold text-white">$5+ USD (5+ GRAM) Miner</span> using External Wallet Funds (TON / USD₮ / TRX) for instant withdrawals + up to 50%/day earnings.
              </p>
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => {
                  triggerHaptic('tab_market');
                  onGoToMarket();
                }}
                className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-[#d97706] via-[#f59e0b] to-[#fbbf24] text-[#0a0d0e] font-extrabold text-xs flex items-center justify-center gap-2 shadow-[0_6px_16px_rgba(245,158,11,0.25)] cursor-pointer"
              >
                <span>Buy $5+ Miner Now ➔</span>
              </motion.button>
            </div>

            {/* Option 2: Complete Daily Ads for 10 Continuous Days (UI Only) */}
            <div className="rounded-2xl bg-[#0a0d0e] border border-cyan-500/40 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/35 text-[10px] font-black uppercase tracking-wider text-cyan-300">
                  <Sparkles className="w-3 h-3" />
                  Option 2 · Free Unlock
                </span>
                <span className="text-[11px] font-bold text-cyan-400">10-Day Ad Streak</span>
              </div>
              <p className="text-xs text-[#e2e8f0] leading-relaxed">
                Complete <span className="font-bold text-white">Daily Ads continuously for 10 days</span> (never miss a day) to unlock <span className="font-bold text-[#34d399]">Free Lifetime Withdrawals</span> with $0 deposit!
              </p>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold">
                  <span className="text-[#94a3b8]">10-Day Continuous Progress</span>
                  <span className="text-cyan-300">{streakDays} / 10 Days</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#13191b] overflow-hidden border border-[#1e292d]">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 rounded-full transition-all"
                    style={{ width: `${Math.min(100, (streakDays / 10) * 100)}%` }}
                  />
                </div>
              </div>
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  if (onGoToWatchAds) {
                    onGoToWatchAds();
                  } else {
                    onClose();
                  }
                }}
                className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-[#052e1f] font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-[0_6px_16px_rgba(6,182,212,0.24)] cursor-pointer"
              >
                <PlayCircle className="w-4 h-4 shrink-0" />
                <span>Complete Daily Ads (10 Days Free) ➔</span>
              </motion.button>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('modal_close');
                onClose();
              }}
              className="w-full min-h-[38px] rounded-xl bg-[#0a0d0e] border border-[#1e292d] text-xs font-bold text-[#94a3b8] hover:text-white cursor-pointer"
            >
              Close
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
