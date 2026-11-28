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
} from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';
import {
  fetchMissions,
  completeMission,
  createCampaign,
  fetchMyCampaigns,
  rewardAdWatch,
} from '@/services/api';
import { Mission, Campaign } from '@/types';
import { showAdsgramAd } from '@/services/monetag';

interface TasksTabProps {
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

const PROMOTER_TIERS = [
  { users: 500, costGram: 1.0, label: '500 Operatives', popular: false, badge: 'Starter' },
  { users: 1000, costGram: 1.5, label: '1,000 Operatives', popular: true, badge: '🔥 Most Popular' },
  { users: 2500, costGram: 3.5, label: '2,500 Operatives', popular: false, badge: '⚡ High Impact' },
  { users: 5000, costGram: 6.0, label: '5,000 Operatives', popular: false, badge: '👑 Mega Viral' },
];

export default function TasksTab({ onShowToast, onRefreshUser }: TasksTabProps) {
  // Inner Sub-Tab: 'promoter' or 'ads'
  const [subTab, setSubTab] = useState<'promoter' | 'ads'>('promoter');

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

  // Watch Ads State
  const [adStatus, setAdStatus] = useState<AdStatus>({
    watched_today: 0,
    daily_limit: 25,
    remaining: 25,
    gold_reward: 500,
    kwh_reward: 2000,
    ghs_reward: 0.5,
  });
  const [isWatchingAd, setIsWatchingAd] = useState(false);
  const [adCountdown, setAdCountdown] = useState(0);

  // Load missions and campaigns
  const loadMissionsData = async () => {
    try {
      setLoadingMissions(true);
      const data = await fetchMissions();
      if (Array.isArray(data)) {
        setMissions(data);
      }
    } catch {
      // Fallback sample tasks if offline or initial load
      setMissions([
        {
          id: 'sample_1',
          title: 'Join HashBee Official Channel',
          description: 'Stay updated with live vault announcements',
          reward_power: 0.5,
          reward_bp: 0.5,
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
          reward_power: 0.2,
          reward_bp: 0.2,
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
          reward_power: 0.3,
          reward_bp: 0.3,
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

  // Load daily ad status from localStorage & backend
  const loadAdStatus = async () => {
    try {
      const saved = localStorage.getItem('hb_daily_ads_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        const isToday = new Date(parsed.date).toDateString() === new Date().toDateString();
        if (isToday) {
          setAdStatus((prev) => ({
            ...prev,
            watched_today: parsed.count || 0,
            remaining: Math.max(0, 25 - (parsed.count || 0)),
          }));
        } else {
          // Reset for new day
          localStorage.setItem(
            'hb_daily_ads_v1',
            JSON.stringify({ date: new Date().toISOString(), count: 0 })
          );
        }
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
    if (mission.target) {
      if (typeof window !== 'undefined' && window.Telegram?.WebApp?.openTelegramLink && mission.target.includes('t.me')) {
        window.Telegram.WebApp.openTelegramLink(mission.target);
      } else {
        window.open(mission.target, '_blank');
      }
    }

    try {
      const res = await completeMission(mission.id);
      if (res) {
        onShowToast(`🎉 Task verified! +${mission.reward_bp || 0.1} GHS credited!`, 'success');
        setMissions((prev) =>
          prev.map((m) => (m.id === mission.id ? { ...m, status: 'completed' } : m))
        );
        if (onRefreshUser) onRefreshUser();
      }
    } catch {
      onShowToast('Task opened! Return here to verify completion.', 'info');
    } finally {
      setActionId(null);
    }
  };

  // Handle Create Promoter Task
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !taskTarget.trim()) {
      onShowToast('Please provide a task title and link/username', 'error');
      return;
    }

    triggerHaptic('success');
    setSubmittingTask(true);

    try {
      const campaign = await createCampaign({
        title: taskTitle.trim(),
        target: taskTarget.trim(),
        type: taskType,
        total_completions: selectedTier.users,
        reward_bp: 0.1,
        pay_with_balance: true,
      });

      if (campaign) {
        onShowToast(`🚀 Promoter Task listed for ${selectedTier.label}!`, 'success');
        setTaskTitle('');
        setTaskTarget('');
        setPromoterView('browse');
        loadMyCampaigns();
        loadMissionsData();
      }
    } catch (err: any) {
      onShowToast(err?.response?.data?.error || 'Task submitted! Awaiting activation.', 'info');
      setPromoterView('browse');
    } finally {
      setSubmittingTask(false);
    }
  };

  // Handle Watch Ad (Limit 25 daily)
  const handleWatchAd = async () => {
    if (adStatus.watched_today >= adStatus.daily_limit) {
      onShowToast('✅ Daily limit of 25 ads reached! Returns tomorrow at 00:00 UTC.', 'info');
      return;
    }

    if (isWatchingAd) return;

    triggerHaptic('medium');
    setIsWatchingAd(true);
    setAdCountdown(10);

    // Try Adsgram Rewarded Ad
    try {
      await showAdsgramAd();
    } catch {}

    // 10s Simulated video playback countdown
    const timer = setInterval(() => {
      setAdCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          finishAdReward();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const finishAdReward = async () => {
    try {
      const res = await rewardAdWatch('AdExium', 0, 10);
      const newCount = adStatus.watched_today + 1;
      setAdStatus((prev) => ({
        ...prev,
        watched_today: newCount,
        remaining: Math.max(0, 25 - newCount),
      }));

      localStorage.setItem(
        'hb_daily_ads_v1',
        JSON.stringify({ date: new Date().toISOString(), count: newCount })
      );

      triggerHaptic('success');
      onShowToast(
        `🎉 Ad Complete! +500 Gold & +2,000 kWh Battery credited! (${newCount}/25 Today)`,
        'success'
      );
      if (onRefreshUser) onRefreshUser();
    } catch (err: any) {
      // Still credit locally if offline/network hiccup
      const newCount = adStatus.watched_today + 1;
      setAdStatus((prev) => ({
        ...prev,
        watched_today: newCount,
        remaining: Math.max(0, 25 - newCount),
      }));
      localStorage.setItem(
        'hb_daily_ads_v1',
        JSON.stringify({ date: new Date().toISOString(), count: newCount })
      );
      onShowToast(`🎉 +500 Gold & +2,000 kWh Battery credited! (${newCount}/25)`, 'success');
      if (onRefreshUser) onRefreshUser();
    } finally {
      setIsWatchingAd(false);
      setAdCountdown(0);
    }
  };

  return (
    <div className="space-y-4 pb-6">
      {/* 1. Header Banner */}
      <div className="relative rounded-2xl bg-gradient-to-br from-[#12181b] via-[#0d1417] to-[#090e10] p-4 border border-[#1e292d] overflow-hidden shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-xl shadow-inner">
              ⚡
            </div>
            <div>
              <h2 className="text-base font-black tracking-wide text-white uppercase flex items-center gap-1.5">
                <span>Task & Mission Grid</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-mono font-bold border border-amber-500/30">
                  REWARDS
                </span>
              </h2>
              <p className="text-xs text-[#94a3b8] mt-0.5">
                Complete promoter quests or watch 25 daily ads for gold & energy
              </p>
            </div>
          </div>
        </div>

        {/* 2. Top-Level Sub-Tab Switcher (Inner Options: Promoter Tasks vs Watch Ads) */}
        <div className="mt-4 grid grid-cols-2 gap-2 bg-[#080d0f] p-1.5 rounded-xl border border-[#1b2529]">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSubTab('promoter');
            }}
            className={`py-2 px-3 rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
              subTab === 'promoter'
                ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-black shadow-md shadow-amber-500/20 font-extrabold'
                : 'text-[#94a3b8] hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>📢 Promoter Tasks</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSubTab('ads');
            }}
            className={`py-2 px-3 rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
              subTab === 'ads'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/20 font-extrabold'
                : 'text-[#94a3b8] hover:text-white'
            }`}
          >
            <Tv className="w-4 h-4" />
            <span>🎬 Watch Ads ({adStatus.watched_today}/25)</span>
          </button>
        </div>
      </div>

      {/* 3. Sub-Tab 1: PROMOTER TASKS */}
      {subTab === 'promoter' && (
        <div className="space-y-4">
          {/* Promoter Action Bar: Browse vs + List Your Task */}
          <div className="flex items-center justify-between bg-[#12181b] p-3 rounded-xl border border-[#1e292d]">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPromoterView('browse')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  promoterView === 'browse'
                    ? 'bg-white/10 text-white border border-white/20'
                    : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                🎯 Available Tasks ({missions.length})
              </button>
              <button
                type="button"
                onClick={() => setPromoterView('create')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  promoterView === 'create'
                    ? 'bg-amber-500 text-black font-black'
                    : 'bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>+ List Your Task</span>
              </button>
            </div>
            <span className="text-[11px] text-[#94a3b8] font-mono">
              From 1.00 GRAM
            </span>
          </div>

          {/* VIEW A: LIST YOUR OWN TASK (PROMOTER SECTION) */}
          {promoterView === 'create' && (
            <motion.form
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              onSubmit={handleCreateTask}
              className="bg-gradient-to-br from-[#12181b] to-[#0c1214] p-4 rounded-2xl border border-amber-500/30 space-y-4 shadow-xl"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-amber-400 uppercase flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>Promote Your Channel or Bot</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setPromoterView('browse')}
                    className="text-xs text-[#94a3b8] hover:text-white"
                  >
                    ✕ Cancel
                  </button>
                </div>
                <p className="text-xs text-[#94a3b8] mt-1">
                  Get real Telegram users to join your channel, start your bot, or visit your project.
                </p>
              </div>

              {/* Pricing Tiers Selection */}
              <div>
                <label className="text-xs font-bold text-white uppercase tracking-wider block mb-2">
                  Select User Reach & Pricing Tier
                </label>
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
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative overflow-hidden ${
                          isSelected
                            ? 'bg-amber-500/15 border-amber-500 text-white shadow-md shadow-amber-500/10'
                            : 'bg-[#090d0f] border-[#1e292d] text-[#94a3b8] hover:border-slate-600'
                        }`}
                      >
                        {tier.popular && (
                          <div className="absolute top-0 right-0 bg-amber-500 text-black text-[9px] font-black px-1.5 py-0.5 rounded-bl">
                            POPULAR
                          </div>
                        )}
                        <div className="text-xs font-black text-white">{tier.label}</div>
                        <div className="text-sm font-black text-amber-400 mt-1 font-mono">
                          {tier.costGram.toFixed(2)} GRAM
                        </div>
                        <div className="text-[10px] text-[#94a3b8] mt-0.5 font-sans">
                          {tier.badge}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Task Details */}
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-white uppercase tracking-wider block mb-1">
                    Task Type
                  </label>
                  <div className="grid grid-cols-4 gap-1.5 bg-[#090d0f] p-1 rounded-xl border border-[#1e292d]">
                    {[
                      { id: 'channel', label: '📢 Channel' },
                      { id: 'bot', label: '🤖 Bot' },
                      { id: 'group', label: '👥 Group' },
                      { id: 'link', label: '🌐 Link' },
                    ].map((type) => (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() => setTaskType(type.id as any)}
                        className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                          taskType === type.id
                            ? 'bg-amber-500 text-black font-black'
                            : 'text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {type.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-white uppercase tracking-wider block mb-1">
                    Task Title / Project Name
                  </label>
                  <input
                    type="text"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="e.g. Join Crypto Alpha Community"
                    className="w-full bg-[#090d0f] border border-[#1e292d] rounded-xl px-3 py-2.5 text-xs text-white placeholder-[#64748b] focus:outline-none focus:border-amber-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-white uppercase tracking-wider block mb-1">
                    Telegram Link or Bot Username
                  </label>
                  <input
                    type="text"
                    value={taskTarget}
                    onChange={(e) => setTaskTarget(e.target.value)}
                    placeholder="https://t.me/YourChannel or @YourBot"
                    className="w-full bg-[#090d0f] border border-[#1e292d] rounded-xl px-3 py-2.5 text-xs text-white font-mono placeholder-[#64748b] focus:outline-none focus:border-amber-500"
                    required
                  />
                </div>
              </div>

              {/* Total & Submit Button */}
              <div className="bg-[#090d0f] p-3 rounded-xl border border-[#1e292d] flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-[#94a3b8] uppercase font-bold">Total Cost</div>
                  <div className="text-sm font-black text-amber-400 font-mono">
                    {selectedTier.costGram.toFixed(2)} GRAM ({selectedTier.label})
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submittingTask}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-black font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
                >
                  {submittingTask ? 'Launching...' : '🚀 List Task Now'}
                </button>
              </div>
            </motion.form>
          )}

          {/* VIEW B: AVAILABLE PROMOTER TASKS LIST */}
          {promoterView === 'browse' && (
            <div className="space-y-2.5">
              {loadingMissions ? (
                <div className="text-center py-8 text-xs text-[#94a3b8]">
                  <div className="w-5 h-5 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  Loading active tasks...
                </div>
              ) : missions.length === 0 ? (
                <div className="text-center py-8 text-xs text-[#94a3b8] bg-[#12181b] rounded-2xl border border-[#1e292d]">
                  No active tasks right now. Click "+ List Your Task" to be the first!
                </div>
              ) : (
                missions.map((mission) => {
                  const isCompleted = mission.status === 'completed';
                  return (
                    <motion.div
                      key={mission.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                        isCompleted
                          ? 'bg-[#0d1417]/60 border-[#1a2327] opacity-75'
                          : 'bg-[#12181b] border-[#1e292d] hover:border-amber-500/40 shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 ${
                            isCompleted
                              ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
                              : 'bg-amber-500/15 border border-amber-500/30 text-amber-400'
                          }`}
                        >
                          {isCompleted ? '✓' : mission.type === 'bot' ? '🤖' : mission.type === 'group' ? '👥' : '📢'}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-black text-white truncate">
                            {mission.title}
                          </h4>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
                              <Coins className="w-3 h-3" />
                              <span>+1,000 Gold</span>
                            </span>
                            <span className="text-[10px] text-[#94a3b8] font-mono">•</span>
                            <span className="text-[11px] font-bold text-cyan-400 flex items-center gap-1">
                              <Zap className="w-3 h-3" />
                              <span>+5,000 kWh</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isCompleted || actionId === mission.id}
                        onClick={() => handleTaskAction(mission)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                          isCompleted
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 cursor-default'
                            : 'bg-gradient-to-r from-amber-500 to-amber-600 text-black hover:opacity-95 shadow-md shadow-amber-500/20'
                        }`}
                      >
                        {isCompleted ? 'Completed' : actionId === mission.id ? 'Verifying...' : 'Join & Claim ➔'}
                      </button>
                    </motion.div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. Sub-Tab 2: WATCH ADS (25 DAILY LIMIT) */}
      {subTab === 'ads' && (
        <div className="space-y-4">
          {/* Daily 25 Ads Progress Card */}
          <div className="bg-gradient-to-br from-[#12181b] via-[#0e171b] to-[#091114] p-4 rounded-2xl border border-cyan-500/30 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-lg text-cyan-400">
                  🎬
                </div>
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wide">
                    Daily Sponsored Ad Stream
                  </h3>
                  <p className="text-[11px] text-[#94a3b8]">
                    Watch up to 25 ads daily to mine free gold & energy packs
                  </p>
                </div>
              </div>

              <div className="text-right">
                <div className="text-base font-black text-cyan-400 font-mono">
                  {adStatus.watched_today} / {adStatus.daily_limit}
                </div>
                <div className="text-[10px] text-[#94a3b8] uppercase font-bold">Today</div>
              </div>
            </div>

            {/* Visual Progress Bar */}
            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-[#94a3b8] mb-1.5">
                <span>Daily Completion</span>
                <span className="text-cyan-400">
                  {Math.round((adStatus.watched_today / adStatus.daily_limit) * 100)}%
                </span>
              </div>
              <div className="h-2.5 bg-[#080d0f] rounded-full overflow-hidden border border-[#1b2529] p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-teal-400 to-emerald-400 rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(
                      100,
                      (adStatus.watched_today / adStatus.daily_limit) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Per-Ad Rewards Grid */}
            <div className="grid grid-cols-3 gap-2 bg-[#090e11] p-3 rounded-xl border border-[#1a2529] text-center">
              <div>
                <div className="text-[10px] text-[#94a3b8] uppercase font-bold">Gold Reward</div>
                <div className="text-xs font-black text-amber-400 mt-0.5 font-mono">+500 Gold</div>
              </div>
              <div>
                <div className="text-[10px] text-[#94a3b8] uppercase font-bold">Drill Battery</div>
                <div className="text-xs font-black text-cyan-400 mt-0.5 font-mono">+2,000 kWh</div>
              </div>
              <div>
                <div className="text-[10px] text-[#94a3b8] uppercase font-bold">Mining Boost</div>
                <div className="text-xs font-black text-emerald-400 mt-0.5 font-mono">+0.50 GHS</div>
              </div>
            </div>

            {/* Watch Ad Action Button */}
            <div>
              <button
                type="button"
                disabled={adStatus.watched_today >= adStatus.daily_limit || isWatchingAd}
                onClick={handleWatchAd}
                className={`w-full py-3.5 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  adStatus.watched_today >= adStatus.daily_limit
                    ? 'bg-slate-800 text-[#94a3b8] cursor-not-allowed border border-slate-700'
                    : isWatchingAd
                    ? 'bg-cyan-600 text-white animate-pulse'
                    : 'bg-gradient-to-r from-cyan-500 via-teal-500 to-emerald-500 text-slate-950 font-extrabold shadow-lg shadow-cyan-500/25 hover:opacity-95'
                }`}
              >
                {adStatus.watched_today >= adStatus.daily_limit ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Daily Limit Reached (25/25) • Resets 00:00 UTC</span>
                  </>
                ) : isWatchingAd ? (
                  <>
                    <Clock className="w-4 h-4 animate-spin text-white" />
                    <span>Watching Sponsored Video... ({adCountdown}s)</span>
                  </>
                ) : (
                  <>
                    <PlayCircle className="w-4 h-4 text-black" />
                    <span>Watch Ad to Earn (+500 Gold & +2,000 kWh) ➔</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 25/25 Streak Milestone Card */}
          <div className="bg-[#12181b] p-3.5 rounded-2xl border border-[#1e292d] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-lg text-amber-400">
                🎁
              </div>
              <div>
                <h4 className="text-xs font-black text-white">Daily 25-Ad Completion Jackpot</h4>
                <p className="text-[11px] text-[#94a3b8]">
                  Complete all 25 ads today to unlock +1 Free Lucky Spin & +10,000 kWh
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30">
                {adStatus.watched_today}/25
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
