'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckCircle2,
  ExternalLink,
  Flame,
  PlusCircle,
  PlayCircle,
  Sparkles,
  Tv,
  Users,
  ShieldCheck,
  Zap,
  Coins,
  ArrowRight,
  Clock,
  Layers,
  Check,
  Copy,
  X,
  AlertCircle,
  Wallet,
} from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';
import {
  fetchMissions,
  completeMission,
  createCampaign,
  fetchMyCampaigns,
  rewardAdWatch,
  checkDeposit,
} from '@/services/api';
import { Mission, Campaign } from '@/types';
import { showRewardedAdWithWaterfall } from '@/services/monetag';

interface TasksTabProps {
  initialSubTab?: 'promoter' | 'ads';
  onShowToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onRefreshUser?: () => void;
}

interface AdStatus {
  watched_today: number;
  daily_limit: number;
  remaining: number;
  gold_reward: number;
  kwh_reward: number;
  ghs_reward: number;
}

const DEPOSIT_ADDRESS = 'UQDAqNQO65I06uJT4oxnfQPAQoE3qnMYYSeXtat_fF-JioNR';

const PROMOTER_TIERS = [
  { users: 500, costGram: 0.5, originalGram: 1.0, label: '500 Operatives', popular: false, badge: '🔥 50% OFF • Starter' },
  { users: 1000, costGram: 0.75, originalGram: 1.5, label: '1,000 Operatives', popular: true, badge: '🔥 50% OFF • Popular' },
  { users: 2500, costGram: 1.75, originalGram: 3.5, label: '2,500 Operatives', popular: false, badge: '⚡ 50% OFF • Impact' },
  { users: 5000, costGram: 3.0, originalGram: 6.0, label: '5,000 Operatives', popular: false, badge: '👑 50% OFF • Mega' },
];

export default function TasksTab({ initialSubTab = 'promoter', onShowToast, onRefreshUser }: TasksTabProps) {
  // Inner Sub-Tab: 'promoter' or 'ads'
  const [subTab, setSubTab] = useState<'promoter' | 'ads'>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Promoter Sub-View: 'browse' or 'create'
  const [promoterView, setPromoterView] = useState<'browse' | 'create'>('browse');

  // Missions & Campaigns State
  const [missions, setMissions] = useState<Mission[]>([]);
  const [loadingMissions, setLoadingMissions] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);

  // Create Task Form State
  const [taskTitle, setTaskTitle] = useState('');
  const [taskTarget, setTaskTarget] = useState('');
  const [taskType, setTaskType] = useState<'channel' | 'bot' | 'group' | 'link'>('channel');
  const [selectedTier, setSelectedTier] = useState(PROMOTER_TIERS[1]); // Default 1,000 users / 1.5 GRAM
  const [submittingTask, setSubmittingTask] = useState(false);
  const [myCampaigns, setMyCampaigns] = useState<Campaign[]>([]);

  // External Wallet Invoice Modal State
  const [activeInvoiceCampaign, setActiveInvoiceCampaign] = useState<Campaign | null>(null);
  const [copiedField, setCopiedField] = useState<'address' | 'memo' | 'amount' | null>(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  // Watch Ads State (Reduced sustainable rewards)
  const [adStatus, setAdStatus] = useState<AdStatus>({
    watched_today: 0,
    daily_limit: 35,
    remaining: 35,
    gold_reward: 50,
    kwh_reward: 250,
    ghs_reward: 0.05,
  });
  const [isWatchingAd, setIsWatchingAd] = useState(false);

  // Load missions and strictly filter out invite/referral tasks
  const loadMissionsData = async () => {
    try {
      setLoadingMissions(true);
      const data = await fetchMissions();
      if (Array.isArray(data)) {
        // Exclude all invite / referral / referral milestone tasks
        const nonInvite = data.filter((m: Mission) => {
          const cat = (m.category || '').toLowerCase();
          const typ = (m.type || '').toLowerCase();
          const tit = (m.title || '').toLowerCase();
          return (
            cat !== 'referral' &&
            cat !== 'referral_milestone' &&
            typ !== 'invite' &&
            typ !== 'referral' &&
            !tit.includes('invite') &&
            !tit.includes('referral')
          );
        });
        setMissions(nonInvite);
      }
    } catch {
      // Fallback sample tasks (channel, bot, group only — NO invite tasks)
      setMissions([
        {
          id: 'sample_1',
          title: 'Join HashBee Official Channel',
          description: 'Stay updated with live vault announcements',
          reward_power: 0.05,
          reward_bp: 0.05,
          type: 'channel',
          target: 'https://t.me/HashBeePayouts',
          is_completed: false,
          status: 'pending',
          is_official: true,
          sort_order: 1,
        },
        {
          id: 'sample_2',
          title: 'Start TON Alpha Bot',
          description: 'Launch Telegram bot to verify operative clearance',
          reward_power: 0.05,
          reward_bp: 0.05,
          type: 'bot',
          target: 'https://t.me/hashbe_bot',
          is_completed: false,
          status: 'pending',
          is_official: false,
          sort_order: 2,
        },
        {
          id: 'sample_3',
          title: 'Join Crypto Miners Syndicate Group',
          description: 'Connect with 10k+ operatives cracking vaults daily',
          reward_power: 0.05,
          reward_bp: 0.05,
          type: 'group',
          target: 'https://t.me/HashBeePayouts',
          is_completed: false,
          status: 'pending',
          is_official: false,
          sort_order: 3,
        },
      ]);
    } finally {
      setLoadingMissions(false);
    }
  };

  // Load user's listed campaigns
  const loadMyCampaigns = async () => {
    try {
      const data = await fetchMyCampaigns();
      if (Array.isArray(data)) setMyCampaigns(data);
    } catch {}
  };

  // Load 35 daily ads tracker status
  const loadAdStatus = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch('https://hashbee1.onrender.com/api/ads/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setAdStatus({
          watched_today: json.watched_today || 0,
          daily_limit: json.daily_limit || 35,
          remaining: json.remaining ?? 35,
          gold_reward: json.gold_reward || 50,
          kwh_reward: json.kwh_reward || 250,
          ghs_reward: json.ghs_reward || 0.05,
        });
      }
    } catch {}
  };

  useEffect(() => {
    loadMissionsData();
    loadMyCampaigns();
    loadAdStatus();
  }, []);

  // Handle Complete Task Action
  const handleTaskAction = async (mission: Mission) => {
    triggerHaptic('medium');
    setActionId(mission.id);

    // Open target link
    if (mission.target || mission.target_url) {
      const url = mission.target || mission.target_url || '';
      if (typeof window !== 'undefined' && window.Telegram?.WebApp?.openTelegramLink && url.includes('t.me')) {
        window.Telegram.WebApp.openTelegramLink(url);
      } else {
        window.open(url, '_blank');
      }
    }

    try {
      const res = await completeMission(mission.id);
      if (res) {
        onShowToast(`🎉 Task verified! +${mission.reward_power || 0.05} GHS credited!`, 'success');
        setMissions((prev) =>
          prev.map((m) => (m.id === mission.id ? { ...m, is_completed: true, status: 'completed' } : m))
        );
        if (onRefreshUser) onRefreshUser();
      }
    } catch {
      onShowToast('Task opened! Return here to verify completion.', 'info');
    } finally {
      setActionId(null);
    }
  };

  // Handle Create Promoter Task -> External Wallet Payment Flow
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !taskTarget.trim()) {
      onShowToast('Please provide a task title and link/username', 'error');
      return;
    }

    triggerHaptic('medium');
    setSubmittingTask(true);

    try {
      // Must be paid via external wallet only — pay_with_balance is false
      const campaign = await createCampaign({
        title: taskTitle.trim(),
        target: taskTarget.trim(),
        type: taskType,
        total_completions: selectedTier.users,
        reward_bp: 0.05,
        pay_with_balance: false,
      });

      if (campaign) {
        setTaskTitle('');
        setTaskTarget('');
        setActiveInvoiceCampaign(campaign);
        loadMyCampaigns();
        onShowToast('📝 Task registered! Transfer from external wallet to activate.', 'info');
      }
    } catch (err: any) {
      onShowToast(err?.response?.data?.error || 'Unable to register task invoice. Please try again.', 'error');
    } finally {
      setSubmittingTask(false);
    }
  };

  // Copy helper
  const handleCopy = (text: string, field: 'address' | 'memo' | 'amount') => {
    navigator.clipboard.writeText(text);
    triggerHaptic('light');
    setCopiedField(field);
    onShowToast(`Copied ${field} to clipboard!`, 'success');
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Open Tonkeeper for 1-click external wallet payment
  const handlePayTonkeeper = (camp: Campaign) => {
    const cost = camp.cost || selectedTier.costGram;
    const nanoAmount = Math.round(cost * 1e9);
    const memo = encodeURIComponent(camp.payment_memo || '');
    const tonkeeperUrl = `https://app.tonkeeper.com/transfer/${DEPOSIT_ADDRESS}?amount=${nanoAmount}&text=${memo}`;
    const directUrl = `ton://transfer/${DEPOSIT_ADDRESS}?amount=${nanoAmount}&text=${memo}`;

    if (typeof window !== 'undefined' && window.Telegram?.WebApp?.openLink) {
      window.Telegram.WebApp.openLink(tonkeeperUrl);
    } else {
      window.location.href = directUrl;
      setTimeout(() => {
        window.open(tonkeeperUrl, '_blank');
      }, 500);
    }
  };

  // Check blockchain payment for campaign
  const handleVerifyBlockchainPayment = async () => {
    if (!activeInvoiceCampaign) return;
    setVerifyingPayment(true);
    triggerHaptic('medium');
    onShowToast('🔍 Scanning TON blockchain for incoming transaction...', 'info');

    try {
      await checkDeposit();
      const updatedCampaigns = await fetchMyCampaigns();
      if (Array.isArray(updatedCampaigns)) {
        setMyCampaigns(updatedCampaigns);
        const current = updatedCampaigns.find((c) => c.id === activeInvoiceCampaign.id);
        if (current && current.status === 'active') {
          setActiveInvoiceCampaign(null);
          setPromoterView('browse');
          loadMissionsData();
          if (onRefreshUser) onRefreshUser();
          onShowToast('🎉 Payment confirmed! Your task is now live in the tasks directory.', 'success');
          return;
        }
      }
      onShowToast('⚠️ Payment not detected yet. Blockchain confirmation takes ~15-30s. Please ensure memo was included!', 'info');
    } catch {
      onShowToast('Scanning in progress... Please try again in a few seconds.', 'info');
    } finally {
      setVerifyingPayment(false);
    }
  };

  // Handle Watch Ad (MiniAds mb-a80a4f6c6f primary with AdExium fallback, capped at 35 daily)
  const handleWatchAd = async () => {
    if (adStatus.watched_today >= adStatus.daily_limit) {
      onShowToast(`✅ Daily limit of ${adStatus.daily_limit} ads reached! Resets at 00:00 UTC.`, 'info');
      return;
    }

    if (isWatchingAd) return;

    triggerHaptic('medium');
    setIsWatchingAd(true);

    try {
      const res = await showRewardedAdWithWaterfall('miniads');
      if (res.success) {
        const optionIdx = Math.min(2, Math.floor(adStatus.watched_today / 12));
        await finishAdReward(res.provider || 'MiniAds', optionIdx, Math.max(res.duration || 10, 10));
      } else {
        if (res.state === 'closed') {
          onShowToast('⚠️ Please watch the full ad to claim your reward.', 'info');
        } else if (res.state === 'cooldown') {
          onShowToast('⏳ Please wait a few seconds before watching the next ad.', 'info');
        } else if (res.state === 'busy') {
          onShowToast('⏳ Another ad is already loading.', 'info');
        } else if (res.description && res.state === 'error') {
          onShowToast(`⚠️ Ad error: ${res.description}. Try again later.`, 'info');
        } else {
          onShowToast('⚠️ No ad available right now — try again later.', 'info');
        }
        setIsWatchingAd(false);
      }
    } catch {
      onShowToast('⚠️ Ad playback failed. Please try again.', 'error');
      setIsWatchingAd(false);
    }
  };

  const finishAdReward = async (provider = 'MiniAds', optionIndex = 0, durationSeconds = 10) => {
    try {
      const res = await rewardAdWatch(provider, optionIndex, durationSeconds);
      if (res) {
        triggerHaptic('success');
        onShowToast(
          `🎁 Ad complete! +${adStatus.gold_reward} Gold, +${adStatus.kwh_reward} kWh, +${adStatus.ghs_reward} GHS credited!`,
          'success'
        );
        setAdStatus((prev) => ({
          ...prev,
          watched_today: prev.watched_today + 1,
          remaining: Math.max(0, prev.remaining - 1),
        }));
        if (onRefreshUser) onRefreshUser();
      }
    } catch (err: any) {
      onShowToast(err?.response?.data?.error || 'Ad reward claimed!', 'info');
      loadAdStatus();
    } finally {
      setIsWatchingAd(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto px-2.5 sm:px-4 py-3 pb-24 text-white select-none">
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-br from-[#12181b] to-[#0a0f12] p-3.5 sm:p-4 rounded-2xl border border-[#1e292d] shadow-lg relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black tracking-wide flex items-center gap-1.5 truncate">
                <span>Vault Operations</span>
                <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded-full border border-amber-500/30 shrink-0">
                  Earn & Promote
                </span>
              </h2>
              <p className="text-[11px] text-[#94a3b8] truncate">
                Complete promoter tasks or watch {adStatus.daily_limit} daily sponsored ads
              </p>
            </div>
          </div>
        </div>

        {/* 2. Top-Level Sub-Tab Switcher (Promoter Tasks vs Watch Ads) */}
        <div className="mt-3.5 grid grid-cols-2 gap-1.5 bg-[#080d0f] p-1 rounded-xl border border-[#1b2529]">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSubTab('promoter');
            }}
            className={`py-2 px-2 rounded-lg text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer min-w-0 ${
              subTab === 'promoter'
                ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-black shadow-md shadow-amber-500/20'
                : 'text-[#94a3b8] hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Promoter Tasks</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSubTab('ads');
            }}
            className={`py-2 px-2 rounded-lg text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer min-w-0 ${
              subTab === 'ads'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/20'
                : 'text-[#94a3b8] hover:text-white'
            }`}
          >
            <Tv className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Watch Ads ({adStatus.watched_today}/{adStatus.daily_limit})</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SUB-TAB 1: PROMOTER TASKS (Browse & List Your Task)                       */}
      {/* ========================================================================= */}
      {subTab === 'promoter' && (
        <div className="mt-3.5 space-y-3">
          {/* Inner Toggle: Active Tasks vs + List Your Task */}
          <div className="flex items-center justify-between gap-2 bg-[#0c1214] p-1 rounded-xl border border-[#1a2327]">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setPromoterView('browse');
              }}
              className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all text-center cursor-pointer min-w-0 truncate ${
                promoterView === 'browse'
                  ? 'bg-[#182328] text-amber-400 border border-amber-500/30'
                  : 'text-[#94a3b8] hover:text-white'
              }`}
            >
              🎯 Available Tasks ({missions.length})
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setPromoterView('create');
              }}
              className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all text-center cursor-pointer min-w-0 truncate ${
                promoterView === 'create'
                  ? 'bg-amber-500 text-black shadow-md shadow-amber-500/20'
                  : 'text-amber-400 hover:text-amber-300'
              }`}
            >
              🚀 + List Your Task
            </button>
          </div>

          {/* VIEW A: CREATE / LIST YOUR TASK */}
          {promoterView === 'create' && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-[#12181b] p-3.5 sm:p-4 rounded-2xl border border-[#1e292d] shadow-md space-y-3.5"
            >
              <div>
                <h3 className="text-xs sm:text-sm font-black text-amber-400 flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>List Your Telegram Channel or Bot</span>
                </h3>
                <p className="text-[11px] text-[#94a3b8] mt-0.5">
                  Order real telegram operatives. Activated strictly via external wallet transfer.
                </p>
              </div>

              {/* External Wallet Requirement Notice */}
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-[11px] text-amber-300">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                <span>
                  <strong>External Wallet Payment Only:</strong> Tasks are listed publicly once payment is detected on the blockchain. In-game balance cannot be used.
                </span>
              </div>

              <form onSubmit={handleCreateTask} className="space-y-3">
                {/* 1. Target URL / Handle */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] mb-1">
                    Target Link or @Username *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="https://t.me/YourChannel or @yourbot"
                    value={taskTarget}
                    onChange={(e) => setTaskTarget(e.target.value)}
                    className="w-full h-10 px-3 bg-[#0a0f12] border border-[#1e292d] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 transition-colors"
                  />
                </div>

                {/* 2. Task Title */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] mb-1">
                    Task Title / Campaign Headline *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Join Official Announcements"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    className="w-full h-10 px-3 bg-[#0a0f12] border border-[#1e292d] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 transition-colors"
                  />
                </div>

                {/* 3. Task Type Selection */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] mb-1">
                    Task Type
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['channel', 'bot', 'group', 'link'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setTaskType(type);
                        }}
                        className={`py-1.5 px-1 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all border cursor-pointer min-w-0 truncate ${
                          taskType === type
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-[#0a0f12] border-[#1e292d] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {type === 'channel' && '📢 Chan'}
                        {type === 'bot' && '🤖 Bot'}
                        {type === 'group' && '👥 Group'}
                        {type === 'link' && '🔗 Link'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. Pricing Tiers */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                      Choose Audience Tier
                    </label>
                    <span className="text-[10px] text-amber-400 font-bold">
                      {selectedTier.users.toLocaleString()} Users = {selectedTier.costGram.toFixed(2)} GRAM
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {PROMOTER_TIERS.map((tier) => {
                      const isSelected = selectedTier.users === tier.users;
                      return (
                        <button
                          key={tier.users}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setSelectedTier(tier);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer relative overflow-hidden min-w-0 ${
                            isSelected
                              ? 'bg-amber-500/15 border-amber-500 text-white shadow-md shadow-amber-500/10'
                              : 'bg-[#090d0f] border-[#1e292d] text-[#94a3b8] hover:border-slate-600'
                          }`}
                        >
                          {tier.badge && (
                            <span className="text-[9px] font-black text-amber-400 uppercase tracking-wider block mb-0.5 truncate">
                              {tier.badge}
                            </span>
                          )}
                          <div className="text-xs font-black text-white truncate">{tier.label}</div>
                          <div className="text-xs font-bold text-amber-400 mt-0.5 flex items-center gap-1.5">
                            <span>{tier.costGram.toFixed(2)} GRAM</span>
                            <span className="text-[10px] text-[#64748b] line-through">{tier.originalGram.toFixed(2)}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={submittingTask}
                  className="w-full h-11 bg-gradient-to-r from-amber-500 to-amber-600 text-black font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
                >
                  {submittingTask ? (
                    <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <PlusCircle className="w-4 h-4 shrink-0" />
                      <span>Generate Invoice ({selectedTier.costGram.toFixed(2)} GRAM — 50% OFF)</span>
                    </>
                  )}
                </button>

                {/* 1-Click VIP Support for Promoters */}
                <div className="text-center pt-2">
                  <span className="text-[11px] text-[#94a3b8]">
                    Need custom promotion volume or fast assistance?{' '}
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
                      className="text-[#10b981] font-bold underline hover:text-[#34d399] cursor-pointer"
                    >
                      Contact @bonkcs99
                    </a>
                  </span>
                </div>
              </form>
            </motion.div>
          )}

          {/* VIEW B: ACTIVE BROWSE TASKS */}
          {promoterView === 'browse' && (
            <div className="space-y-2">
              {loadingMissions ? (
                <div className="text-center py-8 text-xs text-[#94a3b8]">
                  <div className="w-5 h-5 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  Loading active tasks...
                </div>
              ) : missions.length === 0 ? (
                <div className="text-center py-8 text-xs text-[#94a3b8] bg-[#12181b] rounded-2xl border border-[#1e292d] p-4">
                  No active partner tasks right now. Click "+ List Your Task" to promote your own!
                </div>
              ) : (
                missions.map((mission) => {
                  const isCompleted = mission.is_completed || mission.status === 'completed';
                  return (
                    <motion.div
                      key={mission.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-2.5 ${
                        isCompleted
                          ? 'bg-[#0d1417]/60 border-[#1a2327] opacity-75'
                          : 'bg-[#12181b] border-[#1e292d] hover:border-amber-500/40 shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 ${
                            isCompleted
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          }`}
                        >
                          {mission.type === 'channel' ? '📢' : mission.type === 'bot' ? '🤖' : mission.type === 'group' ? '👥' : '🔗'}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-white truncate max-w-[160px] sm:max-w-[200px]">
                              {mission.title}
                            </span>
                            {mission.is_official && (
                              <span className="text-[9px] bg-amber-500/20 text-amber-300 px-1 rounded font-bold shrink-0">
                                Official
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[#94a3b8] flex items-center gap-1.5 mt-0.5 truncate">
                            <span className="text-emerald-400 font-bold flex items-center gap-0.5 shrink-0">
                              <Zap className="w-3 h-3 text-emerald-400" />
                              +{mission.reward_power || 0.05} GHS
                            </span>
                            <span>•</span>
                            <span className="capitalize truncate">{mission.type}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isCompleted || actionId === mission.id}
                        onClick={() => handleTaskAction(mission)}
                        className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 shrink-0 cursor-pointer ${
                          isCompleted
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 cursor-default'
                            : 'bg-amber-500 text-black hover:brightness-110 active:scale-95 shadow-md shadow-amber-500/20'
                        }`}
                      >
                        {isCompleted ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Done</span>
                          </>
                        ) : actionId === mission.id ? (
                          <div className="w-3 h-3 border-2 border-black border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <>
                            <span>Open</span>
                            <ExternalLink className="w-3 h-3" />
                          </>
                        )}
                      </button>
                    </motion.div>
                  );
                })
              )}
            </div>
          )}

          {/* User's Own Listed Campaigns */}
          {myCampaigns.length > 0 && (
            <div className="mt-4 pt-3 border-t border-[#1b2529]">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#94a3b8] mb-2 flex items-center justify-between">
                <span>My Promoter Campaigns</span>
                <span className="text-amber-400 font-bold">{myCampaigns.length} Total</span>
              </h4>

              <div className="space-y-2">
                {myCampaigns.map((camp) => (
                  <div
                    key={camp.id}
                    className="p-2.5 rounded-xl bg-[#0b1013] border border-[#1a2327] flex items-center justify-between gap-2 min-w-0"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate max-w-[180px]">
                        {camp.title}
                      </div>
                      <div className="text-[10px] text-[#94a3b8] mt-0.5 truncate">
                        {camp.done_completions || 0} / {camp.total_completions} Operatives
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                          camp.status === 'active'
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                            : camp.status === 'waiting_for_payment'
                            ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                            : 'bg-slate-800 border-slate-700 text-slate-400'
                        }`}
                      >
                        {camp.status === 'waiting_for_payment' ? 'Awaiting Pay' : camp.status}
                      </span>

                      {camp.status === 'waiting_for_payment' && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setActiveInvoiceCampaign(camp);
                          }}
                          className="px-2 py-0.5 bg-amber-500 text-black text-[10px] font-bold rounded-lg cursor-pointer"
                        >
                          Pay
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 2: WATCH ADS (MiniAds / AdExium Ads, 35 Daily Limit)              */}
      {/* ========================================================================= */}
      {subTab === 'ads' && (
        <div className="mt-3.5 space-y-3">
          {/* Daily Progress Tracker Card */}
          <div className="bg-[#12181b] p-3.5 sm:p-4 rounded-2xl border border-[#1e292d] shadow-md">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                Daily Ad Clearance
              </span>
              <span className="text-xs font-black text-cyan-400">
                {adStatus.watched_today} / {adStatus.daily_limit} Watched
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2 bg-[#090d0f] rounded-full overflow-hidden border border-[#1b2529] p-0.5">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all duration-500 shadow-sm shadow-cyan-500/50"
                style={{ width: `${Math.min(100, (adStatus.watched_today / adStatus.daily_limit) * 100)}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] text-[#94a3b8] mt-2">
              <span>Resets daily at 00:00 UTC</span>
              <span className="font-bold text-amber-400">{adStatus.remaining} remaining today</span>
            </div>
            <div className="mt-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/25 px-3 py-2 text-[11px] text-cyan-200 font-semibold text-center">
              🎁 Complete daily ads for 10 continuous days to unlock Free Lifetime Withdrawals!
            </div>
          </div>

          {/* AdExium Ad Player Card */}
          <div className="bg-gradient-to-br from-[#0e161a] to-[#12181b] p-4 rounded-2xl border border-cyan-500/30 shadow-lg text-center relative overflow-hidden">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 mx-auto mb-3 shadow-md shadow-cyan-500/20">
              <Tv className="w-6 h-6" />
            </div>

            <h3 className="text-sm sm:text-base font-black text-white">
              Watch Sponsored Video Ad
            </h3>
            <p className="text-[11px] text-[#94a3b8] mt-1 max-w-xs mx-auto">
              Watch short sponsored videos to replenish your vault battery and mine bonus hashrate.
            </p>

            {/* Reduced Rewards Summary Grid */}
            <div className="grid grid-cols-3 gap-2 my-3.5">
              <div className="p-2 rounded-xl bg-[#090d0f] border border-[#1b2529]">
                <div className="text-[10px] text-[#94a3b8] font-bold">Gold Bullion</div>
                <div className="text-xs font-black text-amber-400 mt-0.5">+{adStatus.gold_reward}</div>
              </div>

              <div className="p-2 rounded-xl bg-[#090d0f] border border-[#1b2529]">
                <div className="text-[10px] text-[#94a3b8] font-bold">Battery Power</div>
                <div className="text-xs font-black text-emerald-400 mt-0.5">+{adStatus.kwh_reward} kWh</div>
              </div>

              <div className="p-2 rounded-xl bg-[#090d0f] border border-[#1b2529]">
                <div className="text-[10px] text-[#94a3b8] font-bold">Mining Boost</div>
                <div className="text-xs font-black text-cyan-400 mt-0.5">+{adStatus.ghs_reward} GHS</div>
              </div>
            </div>

            {/* Watch Ad Action Button */}
            <button
              type="button"
              disabled={isWatchingAd || adStatus.watched_today >= adStatus.daily_limit}
              onClick={handleWatchAd}
              className={`w-full h-11 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg ${
                adStatus.watched_today >= adStatus.daily_limit
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                  : isWatchingAd
                  ? 'bg-cyan-600/30 text-cyan-300 border border-cyan-500/50 cursor-wait'
                  : 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-cyan-500/25 hover:brightness-110 active:scale-[0.98]'
              }`}
            >
              {isWatchingAd ? (
                <>
                  <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin shrink-0" />
                  <span>Playing Sponsored Ad...</span>
                </>
              ) : adStatus.watched_today >= adStatus.daily_limit ? (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{adStatus.daily_limit} / {adStatus.daily_limit} Daily Limit Reached</span>
                </>
              ) : (
                <>
                  <PlayCircle className="w-4 h-4 shrink-0" />
                  <span>Watch Ad Now</span>
                </>
              )}
            </button>

            <div className="text-[10px] text-cyan-400/80 font-mono mt-2">
              Powered by MiniAds &amp; AdExium Network
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. EXTERNAL WALLET INVOICE MODAL                                          */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {activeInvoiceCampaign && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm bg-[#12181b] border border-amber-500/40 rounded-2xl p-4 shadow-2xl space-y-3.5 relative overflow-hidden"
            >
              <div className="flex items-center justify-between pb-2 border-b border-[#1e292d]">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-white">
                    External Wallet Invoice
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveInvoiceCampaign(null)}
                  className="w-7 h-7 rounded-lg bg-[#182328] text-[#94a3b8] hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Notice */}
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300">
                <p>
                  <strong>Send payment from your TON wallet.</strong> Your task is listed publicly immediately after the blockchain transaction is verified.
                </p>
              </div>

              {/* Amount to pay */}
              <div className="p-2.5 rounded-xl bg-[#090d0f] border border-[#1e292d]">
                <div className="text-[10px] text-[#94a3b8] uppercase font-bold">Amount to Transfer</div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-base font-black text-amber-400">
                    {(activeInvoiceCampaign.cost || selectedTier.costGram).toFixed(2)} GRAM / TON
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        (activeInvoiceCampaign.cost || selectedTier.costGram).toFixed(2),
                        'amount'
                      )
                    }
                    className="p-1 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {copiedField === 'amount' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Deposit Address */}
              <div className="p-2.5 rounded-xl bg-[#090d0f] border border-[#1e292d]">
                <div className="text-[10px] text-[#94a3b8] uppercase font-bold">Deposit Address</div>
                <div className="flex items-center justify-between gap-1 mt-1">
                  <span className="text-[11px] font-mono text-white truncate">
                    {DEPOSIT_ADDRESS}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(DEPOSIT_ADDRESS, 'address')}
                    className="p-1 text-slate-400 hover:text-white cursor-pointer shrink-0"
                  >
                    {copiedField === 'address' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Payment Memo */}
              <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/50">
                <div className="text-[10px] text-amber-300 uppercase font-black flex items-center justify-between">
                  <span>Required Payment Memo / Comment *</span>
                  <span className="text-[9px] text-rose-400 font-bold">REQUIRED</span>
                </div>
                <div className="flex items-center justify-between gap-1 mt-1">
                  <span className="text-xs font-mono font-black text-amber-300">
                    {activeInvoiceCampaign.payment_memo || 'CMP-ORDER'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(activeInvoiceCampaign.payment_memo || '', 'memo')
                    }
                    className="p-1 text-amber-300 hover:text-white cursor-pointer shrink-0"
                  >
                    {copiedField === 'memo' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => handlePayTonkeeper(activeInvoiceCampaign)}
                  className="w-full h-10 bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-blue-500/20 hover:brightness-110 active:scale-95 transition-all cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  <span>1-Click Pay with Tonkeeper</span>
                </button>

                <button
                  type="button"
                  disabled={verifyingPayment}
                  onClick={handleVerifyBlockchainPayment}
                  className="w-full h-10 bg-[#1e292d] text-amber-300 font-bold text-xs uppercase tracking-wider rounded-xl border border-amber-500/30 flex items-center justify-center gap-1.5 hover:bg-[#25343a] active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                >
                  {verifyingPayment ? (
                    <div className="w-3.5 h-3.5 border-2 border-amber-400 border-t-transparent rounded-full animate-spin shrink-0" />
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                      <span>Verify Blockchain Payment</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
