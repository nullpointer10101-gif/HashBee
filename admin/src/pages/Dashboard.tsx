import React, { useState, useEffect } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'

interface AdminStats {
  total_users: number
  active_users_24h: number
  total_gold_stash?: number
  total_energy_kwh?: number
  total_safecrackers?: number
  total_syndicate_earned?: number
  total_honey_supply: number
  total_usd_liability: number
  total_campaign_revenue: number
  pending_withdrawals_count: number
  pending_withdrawal_value?: number
  total_deposits_count?: number
  total_deposited_ton?: number
  total_deposited_gram?: number
  total_deposited_usd?: number
  total_deposited_all?: number
}

interface PendingWithdrawal {
  id: string
  user_id: string
  username: string
  first_name?: string
  telegram_id?: number
  amount_honey: number
  amount_usd: number
  wallet_address: string
  payout_method: string
  status: string
  created_at: string
}

interface UserDetail {
  id: string
  telegram_id: number
  username: string
  first_name: string
  language?: string
  referrer_id?: string
  referral_count: number
  total_deposited?: number
  total_deposited_ton?: number
  total_deposited_gram?: number
  total_deposited_usd?: number
  user_deposits?: any[]
  bp: number
  honey_balance: number
  gold_stash?: number
  energy_kwh?: number
  spin_balance?: number
  last_collect_at?: string
  streak_count?: number
  status: string
  has_collected: boolean
  has_completed_mission: boolean
  created_at: string
  updated_at?: string
}

interface DepositRecord {
  id: string
  user_id: string
  username: string
  first_name: string
  telegram_id: number
  type: string
  amount: number
  currency: string
  tx_hash: string
  description: string
  created_at: string
}

interface Campaign {
  id: string
  title: string
  description: string
  target_url: string
  budget_honey: number
  reward_per_user: number
  status: string
  completed_count: number
  created_at: string
}

export const Dashboard: React.FC<{ token: string; onLogout: () => void }> = ({ token, onLogout }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'withdrawals' | 'deposits' | 'users' | 'campaigns' | 'broadcast' | 'settings'>('overview')
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [withdrawals, setWithdrawals] = useState<PendingWithdrawal[]>([])
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(true)

  // Users tab state
  const [usersList, setUsersList] = useState<UserDetail[]>([])
  const [usersTotal, setUsersTotal] = useState(0)
  const [usersSearch, setUsersSearch] = useState('')
  const [usersSort, setUsersSort] = useState('referrals_desc')
  const [usersStatusFilter, setUsersStatusFilter] = useState('')
  const [usersLoading, setUsersLoading] = useState(false)

  // Deposits ledger state
  const [depositsList, setDepositsList] = useState<DepositRecord[]>([])
  const [depositsLoading, setDepositsLoading] = useState(false)
  const [depositsFilter, setDepositsFilter] = useState('all')
  const [depositsSearch, setDepositsSearch] = useState('')
  const [depositsTotals, setDepositsTotals] = useState({ total_count: 0, total_gram_deposited: 0, total_usdt_equivalent: 0 })

  const loadDeposits = async () => {
    setDepositsLoading(true)
    try {
      const res = await api.get('/deposits', {
        params: {
          type: depositsFilter,
          search: depositsSearch,
          limit: 100,
        }
      })
      setDepositsList(res.data?.deposits || [])
      setDepositsTotals({
        total_count: res.data?.total_count || 0,
        total_gram_deposited: res.data?.total_gram_deposited || 0,
        total_usdt_equivalent: res.data?.total_usdt_equivalent || 0,
      })
    } catch (err: any) {
      toast.error('Failed to load deposits ledger')
    } finally {
      setDepositsLoading(false)
    }
  }

  // User Audit / Deep Dive Modal state
  const [selectedUser, setSelectedUser] = useState<UserDetail | null>(null)
  const [selectedWithdrawalContext, setSelectedWithdrawalContext] = useState<PendingWithdrawal | null>(null)
  const [inspectLoading, setInspectLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  // Settings state
  const [settings, setSettings] = useState({
    min_withdrawal_honey: 10000,
    honey_to_usd_rate: 0.00001,
    tier1_ref_percent: 10,
    tier2_ref_percent: 2.5,
    base_bee_power: 10,
  })

  // Broadcast state
  const SPIN_TEMPLATES = [
    {
      id: 'invest_20_percent_daily',
      label: "🚀 💰 Invest & Earn 20%/Day Cash ($20/$30/$50 Tiers)",
      message: "🚀 🔥 *DEPOSIT & EARN UP TO 20% DAILY CASH!* 💎\n\nHey {name}, put your capital to work 24/7:\n💵 *$20 Deposit* ➔ *$4.00 Daily Cash*\n🔥 *$30 Deposit* ➔ *$6.00 Daily Cash*\n👑 *$50 Deposit* ➔ *$10.00 Daily Cash*\n\n⚡️ Automated daily payouts in *TON, USD₮ & TRX*!\n👇 *Tap below & start earning daily cash:*",
      button: "Start Earning Daily Cash ➔",
    },
    {
      id: 'vip_50_get_10_daily',
      label: "👑 💵 VIP Plan: Invest $50 ➔ Get $10.00/Day Cash",
      message: "👑 🚀 *VIP CASH ENGINE: $50 ➔ $10.00/DAY!* 💰\n\nLock in our highest daily cash return tier:\n💎 *Invest $50 USD₮* ➔ *Collect $10.00 Every 24H*\n📈 *20% Daily ROI* running on autopilot\n💸 Withdraw profits fast in *TON, USD₮ & TRX*\n\n👇 *Activate your $10/Day VIP rig now:*",
      button: "Activate $10/Day VIP Plan ➔",
    },
    {
      id: 'starter_20_get_4_daily',
      label: "⚡️ 💸 Smart Cash Plan: Deposit $20 ➔ Get $4.00/Day",
      message: "⚡️ 🔥 *TURN $20 INTO $4.00 DAILY CASH!* 💸\n\nSimple, fast automated daily cash returns:\n💰 *Deposit $20* ➔ *$4.00/Day Passive Cash*\n🎯 *Deposit $30* ➔ *$6.00/Day Passive Cash*\n✅ Instant top-ups & fast on-chain cashouts\n\n👇 *Open Market & claim daily cash today:*",
      button: "Open Market & Earn 20%/Day ➔",
    },
    {
      id: 'daily_cash_payout_live',
      label: "💸 ⚡️ Daily Cash Payouts Live ➔ Withdraw Anytime",
      message: "💸 ⚡️ *DAILY CASH PAYOUTS DISPATCHED!* 🎉\n\nOperatives are withdrawing real profits every 24 hours:\n💎 *Up to 20% Daily Return* on active plans\n💵 Instant withdrawals in *TON, USD₮ & TRX*\n🔥 Re-invest or cash out anytime — zero fees!\n\n👇 *Check balance & multiply your daily cash:*",
      button: "Withdraw or Re-Invest Cash ➔",
    },
    {
      id: 'compound_cash_multiplier',
      label: "📈 🔥 Compound Profits ➔ Stack $10+/Day Cash",
      message: "📈 🚀 *COMPOUND YOUR BALANCE FOR BIGGER DAILY CASH!* 💎\n\nSmart earners stack plans to unlock 20%/day payouts:\n🪙 Start from *$5, $20, $30 or $50 USD₮*\n⚡️ Earn *$0.60 to $10.00+ EVERY DAY*\n🏆 Fast automated wallet settlements 24/7\n\n👇 *Upgrade your daily cash tier now:*",
      button: "Upgrade Daily Cash Tier ➔",
    },
    {
      id: 'flash_daily_return_alert',
      label: "🥳 🎁 Free Starter Bonus + 20% Daily Cash Return",
      message: "🥳 🚀 *{name}, YOUR DAILY CASH SLOT IS LIVE!* 💰\n\nDeposit today & get paid every single day:\n🎁 *+$0.50 Free Starter Cash* ready inside\n💵 *20% Daily Cash Return* on $20 / $30 / $50 tiers\n⚡️ Direct payouts to *TON, USD₮ & TRX* wallets\n\n👇 *Launch app & activate daily income:*",
      button: "Claim Bonus & Earn Daily Cash ➔",
    },
    {
      id: 'promo_50_off_tasks',
      label: "📣 🔥 50% OFF Promo Tasks (500 Users = 0.50 GRAM)",
      message: "📣 🔥 *50% OFF PROMOTER TASKS LIVE!* 🚀\n\nPromote your channel, bot, or link for HALF price:\n💎 *500 Operatives* ➔ *0.50 GRAM* (was 1.00)\n⚡️ *1,000 Operatives* ➔ *0.75 GRAM* (was 1.50)\n👑 *5,000 Operatives* ➔ *3.00 GRAM* (was 6.00)\n\n👇 *Launch your 50% OFF campaign inside Tasks:*",
      button: "Launch 50% OFF Promo Task ➔",
    },
    {
      id: 'instant_wallet_cashout',
      label: "💸 ⚡️ Instant Wallet Payouts + 20%/Day Miners",
      message: "💸 ⚡️ *REAL CASHOUTS & 20% DAILY MINERS!* 🔥\n\nHey {name}, stop leaving rewards uncollected:\n💵 *$20 Miner* ➔ *$4.00/Day Payouts*\n🔥 *$30 Miner* ➔ *$6.00/Day Payouts*\n👑 *$50 Miner* ➔ *$10.00/Day Payouts*\n\n👇 *Open Wallet & start earning daily cash:*",
      button: "Open Wallet & Start Earning ➔",
    },
    {
      id: 'boss_5_gram_starter',
      label: "👑 💎 $5 (5 GRAM) Master Vault Boss Entry",
      message: "👑 💎 *START WITH MASTER VAULT BOSS ($5 / 5 GRAM)!* 🚀\n\nOur fastest entry miner for daily vault payouts:\n💰 *Entry Tier:* Only *5 GRAM ($5.00)*\n⚡️ *Higher Tiers:* *$20 / $30 / $50* pay *20% Daily Cash*\n💸 Fast on-chain settlements to *TON, USD₮ & TRX*\n\n👇 *Hire your miner & stack daily gold:*",
      button: "Hire $5+ Vault Miner ➔",
    },
    {
      id: 'whale_10_daily_slot',
      label: "🔥 🏆 VIP $50 ➔ $10.00/Day Passive Cash Rig",
      message: "🔥 🏆 *$10.00 EVERY 24H ON AUTOPILOT!* 💰\n\nActive miners are stacking non-stop daily cash:\n🚀 *Apex Overlord ($50)* ➔ *$10.00/Day*\n⚡️ *Cyber Commander ($30)* ➔ *$6.00/Day*\n💎 *Shadow Infiltrator ($20)* ➔ *$4.00/Day*\n\n👇 *Claim your daily cash slot right now:*",
      button: "Activate $10/Day Slot ➔",
    }
  ]
  const [selectedTemplate, setSelectedTemplate] = useState(SPIN_TEMPLATES[0])
  const [broadcastMsg, setBroadcastMsg] = useState(SPIN_TEMPLATES[0].message)
  const [broadcastBtn, setBroadcastBtn] = useState(SPIN_TEMPLATES[0].button)
  const [broadcastTarget, setBroadcastTarget] = useState('')
  const [broadcastLoading, setBroadcastLoading] = useState(false)
  const [broadcastStatus, setBroadcastStatus] = useState<any>(null)
  const [spinResetLoading, setSpinResetLoading] = useState(false)

  // Payout Mirror state
  const [payoutMirrorConfig, setPayoutMirrorConfig] = useState({
    enabled: false,
    source_url: 'https://t.me/s/AiLabRobotPayouts',
    target_channel: '@VaultfinityPayouts',
    last_post_id: 0,
  })
  const [payoutMirrorLoading, setPayoutMirrorLoading] = useState(false)
  const [payoutMirrorSyncing, setPayoutMirrorSyncing] = useState(false)
  const [payoutMirrorTesting, setPayoutMirrorTesting] = useState(false)

  const API_BASE = import.meta.env.VITE_API_URL || 'https://hashbee1.onrender.com'
  const api = axios.create({
    baseURL: `${API_BASE}/api/admin`,
    headers: { Authorization: `Bearer ${token}` },
  })

  const loadData = async () => {
    try {
      const [statsRes, wRes, cRes] = await Promise.all([
        api.get('/dashboard'),
        api.get('/withdrawals'),
        api.get('/campaigns'),
      ])
      const s = statsRes.data || {}
      setStats({
        total_users: s.total_users || 0,
        active_users_24h: s.online_users || s.dau || 0,
        total_gold_stash: s.total_gold_stash || 0,
        total_energy_kwh: s.total_energy_kwh || 0,
        total_safecrackers: s.total_safecrackers || 0,
        total_syndicate_earned: s.total_syndicate_earned || 0,
        total_honey_supply: s.total_honey_issued || 0,
        total_usd_liability: s.total_honey_liability || 0,
        total_campaign_revenue: s.campaign_revenue || 0,
        pending_withdrawals_count: s.pending_withdrawals || 0,
        pending_withdrawal_value: s.pending_withdrawal_value || 0,
        total_deposits_count: s.total_deposits_count || 0,
        total_deposited_ton: s.total_deposited_ton || 0,
        total_deposited_gram: s.total_deposited_gram || 0,
        total_deposited_usd: s.total_deposited_usd || 0,
        total_deposited_all: s.total_deposited_all || 0,
      })
      const wList = wRes.data?.withdrawals || []
      setWithdrawals(wList.map((w: any) => ({
        id: w.id,
        user_id: w.user_id,
        username: w.username || 'operative',
        first_name: w.first_name || '',
        telegram_id: w.telegram_id,
        amount_honey: w.honey_amount || w.amount,
        amount_usd: (w.honey_amount || w.amount),
        wallet_address: w.address,
        payout_method: w.network,
        status: w.status,
        created_at: w.created_at,
      })))
      setCampaigns(cRes.data?.campaigns || [])
    } catch (err: any) {
      setStats({
        total_users: 0,
        active_users_24h: 0,
        total_gold_stash: 0,
        total_energy_kwh: 0,
        total_safecrackers: 0,
        total_syndicate_earned: 0,
        total_honey_supply: 0,
        total_usd_liability: 0,
        total_campaign_revenue: 0,
        pending_withdrawals_count: 0,
        total_deposits_count: 0,
        total_deposited_ton: 0,
        total_deposited_gram: 0,
        total_deposited_usd: 0,
        total_deposited_all: 0,
      })
      setWithdrawals([])
    } finally {
      setLoading(false)
    }
  }

  const loadUsers = async () => {
    setUsersLoading(true)
    try {
      const res = await api.get('/users', {
        params: {
          search: usersSearch.trim() || undefined,
          status: usersStatusFilter || undefined,
          sort: usersSort,
          limit: 50,
        }
      })
      setUsersList(res.data?.users || [])
      setUsersTotal(res.data?.total || 0)
    } catch (err: any) {
      toast.error('Failed to load users list')
    } finally {
      setUsersLoading(false)
    }
  }

  const handleInspectUser = async (userIdentifier: { user_id?: string; username?: string; telegram_id?: number }, withdrawalContext?: PendingWithdrawal) => {
    setSelectedWithdrawalContext(withdrawalContext || null)
    setModalOpen(true)
    setInspectLoading(true)
    setSelectedUser(null)

    try {
      const searchTerm = userIdentifier.username || (userIdentifier.telegram_id ? String(userIdentifier.telegram_id) : userIdentifier.user_id) || ''
      const res = await api.get('/users', {
        params: { search: searchTerm, limit: 10 }
      })
      const foundList: UserDetail[] = res.data?.users || []
      
      // Match by ID, Telegram ID, or Username
      let matched = foundList.find(u => 
        (userIdentifier.user_id && u.id === userIdentifier.user_id) ||
        (userIdentifier.telegram_id && u.telegram_id === userIdentifier.telegram_id) ||
        (userIdentifier.username && u.username?.toLowerCase() === userIdentifier.username.toLowerCase())
      )

      if (!matched && foundList.length > 0) {
        matched = foundList[0]
      }

      if (matched) {
        setSelectedUser(matched)
      } else {
        // Fallback placeholder with whatever we know
        setSelectedUser({
          id: userIdentifier.user_id || 'unknown',
          telegram_id: userIdentifier.telegram_id || 0,
          username: userIdentifier.username || 'unknown',
          first_name: withdrawalContext?.first_name || '',
          referral_count: 0,
          bp: 10,
          honey_balance: withdrawalContext?.amount_honey || 0,
          status: 'active',
          has_collected: true,
          has_completed_mission: true,
          created_at: withdrawalContext?.created_at || new Date().toISOString(),
        })
      }
    } catch (err: any) {
      toast.error('Failed to fetch full user telemetry')
    } finally {
      setInspectLoading(false)
    }
  }

  const handleUpdateStatus = async (userId: string, newStatus: string) => {
    try {
      await api.patch(`/users/${userId}/status`, { status: newStatus, reason: `Admin inspection update to ${newStatus}` })
      toast.success(`User marked as ${newStatus.toUpperCase()}`)
      if (selectedUser && selectedUser.id === userId) {
        setSelectedUser({ ...selectedUser, status: newStatus })
      }
      loadUsers()
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to update user status')
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (activeTab === 'users') {
      loadUsers()
    }
    if (activeTab === 'broadcast') {
      loadPayoutMirrorStatus()
    }
  }, [activeTab, usersSort, usersStatusFilter])

  useEffect(() => {
    if (!broadcastStatus?.is_running) return
    const interval = setInterval(async () => {
      try {
        const res = await api.get('/broadcast/status')
        setBroadcastStatus(res.data)
        if (!res.data.is_running) clearInterval(interval)
      } catch {}
    }, 2000)
    return () => clearInterval(interval)
  }, [broadcastStatus?.is_running])

  const handleApproveWithdrawal = async (id: string) => {
    try {
      await api.patch(`/withdrawals/${id}`, { status: 'approved' })
      toast.success('Withdrawal approved! Payout initiated.')
      setWithdrawals((prev) => prev.filter((w) => w.id !== id))
      if (selectedWithdrawalContext?.id === id) {
        setSelectedWithdrawalContext({ ...selectedWithdrawalContext, status: 'approved' })
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Approval failed')
    }
  }

  const handleRejectWithdrawal = async (id: string) => {
    try {
      await api.patch(`/withdrawals/${id}`, { status: 'rejected', reason: 'Policy violation / suspicious activity' })
      toast.success('Withdrawal rejected. Funds refunded to user.')
      setWithdrawals((prev) => prev.filter((w) => w.id !== id))
      if (selectedWithdrawalContext?.id === id) {
        setSelectedWithdrawalContext({ ...selectedWithdrawalContext, status: 'rejected' })
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Rejection failed')
    }
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/settings', settings)
      toast.success('System settings saved successfully!')
    } catch (err: any) {
      toast.error('Failed to update settings')
    }
  }

  const handleBroadcast = async () => {
    if (!broadcastMsg.trim()) return toast.error('Message required')
    setBroadcastLoading(true)
    try {
      const payload: any = { message: broadcastMsg, button_text: broadcastBtn, button_url: 'https://t.me/hashbe_bot/app', audience: 'all_force' }
      if (broadcastTarget.trim()) { const tid = parseInt(broadcastTarget.trim()); if (!isNaN(tid)) { payload.target_telegram_id = tid; payload.audience = 'single' } }
      const res = await api.post('/broadcast', payload)
      setBroadcastStatus({ is_running: true, total: res.data.total, sent: 0, failed: 0, percent: 0, message: 'Starting...' })
      toast.success(`Broadcast started for ${res.data.total} users!`)
    } catch (err: any) { toast.error(err?.response?.data?.error || 'Broadcast failed') }
    finally { setBroadcastLoading(false) }
  }

  const handleSpinReset = async () => {
    if (!confirm('PERMANENT: Set spin epoch to NOW. Old referrals will NOT grant spins. Only NEW referrals from this moment count. Continue?')) return
    setSpinResetLoading(true)
    try { const res = await api.post('/spin-reset'); toast.success(res.data.message || 'Spin epoch reset permanently!') }
    catch (err: any) { toast.error(err?.response?.data?.error || 'Spin reset failed') }
    finally { setSpinResetLoading(false) }
  }

  const loadPayoutMirrorStatus = async () => {
    setPayoutMirrorLoading(true)
    try {
      const res = await api.get('/payout-mirror/status')
      setPayoutMirrorConfig(res.data)
    } catch (err: any) {
      console.error('Failed to load payout mirror status:', err)
    } finally {
      setPayoutMirrorLoading(false)
    }
  }

  const handleSavePayoutMirror = async (e: React.FormEvent) => {
    e.preventDefault()
    setPayoutMirrorLoading(true)
    try {
      const res = await api.post('/payout-mirror/config', {
        enabled: payoutMirrorConfig.enabled,
        source_url: payoutMirrorConfig.source_url,
        target_channel: payoutMirrorConfig.target_channel,
      })
      toast.success(res.data?.message || 'Payout mirror settings saved!')
      loadPayoutMirrorStatus()
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to save payout mirror config')
    } finally {
      setPayoutMirrorLoading(false)
    }
  }

  const handleSyncPayoutMirror = async () => {
    setPayoutMirrorSyncing(true)
    try {
      const res = await api.post('/payout-mirror/sync')
      toast.success(`🎉 ${res.data?.message || 'Synced proofs!'}`)
      loadPayoutMirrorStatus()
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Sync failed')
    } finally {
      setPayoutMirrorSyncing(false)
    }
  }

  const handleTestPayoutMirror = async () => {
    if (!payoutMirrorConfig.target_channel) {
      return toast.error('Please specify target channel')
    }
    setPayoutMirrorTesting(true)
    try {
      const res = await api.post('/payout-mirror/test', {
        target_channel: payoutMirrorConfig.target_channel
      })
      toast.success(`💎 ${res.data?.message || 'Test proof sent!'}`)
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Test failed')
    } finally {
      setPayoutMirrorTesting(false)
    }
  }

  // Anti-fraud legitimacy calculator
  const getLegitimacyScore = (user: UserDetail) => {
    let score = 0
    const reasons: string[] = []

    if (user.referral_count >= 10) {
      score += 40
      reasons.push(`🔥 Master Syndicate Leader (${user.referral_count} operatives recruited)`)
    } else if (user.referral_count >= 2) {
      score += 20
      reasons.push(`👥 Active Syndicate Recruiter (${user.referral_count} recruits)`)
    }

    if (user.has_collected) {
      score += 20
      reasons.push(`⛏️ Active Safecracker (Drilling Vault)`)
    }

    if (user.has_completed_mission) {
      score += 20
      reasons.push(`🎯 Mission Infiltration Verified (Followed channels/tasks)`)
    }

    if (user.bp > 15) {
      score += 15
      reasons.push(`⚡ Drill Hashrate (${user.bp.toFixed(1)} GHS)`)
    }

    const ageHours = (Date.now() - new Date(user.created_at).getTime()) / (1000 * 60 * 60)
    if (ageHours > 48) {
      score += 15
      reasons.push(`📅 Mature Account (${Math.floor(ageHours / 24)} days active)`)
    } else if (ageHours > 12) {
      score += 5
      reasons.push(`📅 Active for ${Math.floor(ageHours)} hours`)
    }

    let verdict = '🟢 HIGH LEGITIMACY (REAL USER)'
    let badgeClass = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
    if (score >= 60) {
      verdict = '🟢 HIGH LEGITIMACY (ELITE HEIST OPERATIVE)'
      badgeClass = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
    } else if (score >= 35) {
      verdict = '🔵 MODERATE LEGITIMACY (ACTIVE VAULT CRACKER)'
      badgeClass = 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
    } else {
      verdict = '🟡 LOW ACTIVITY / UNVERIFIED OPERATIVE'
      badgeClass = 'bg-amber-500/20 text-amber-300 border-amber-500/40'
    }

    return { score, verdict, badgeClass, reasons }
  }

  return (
    <div className="min-h-screen min-h-[100dvh] bg-slate-950 text-slate-100 flex flex-col md:flex-row overflow-x-hidden">
      {/* Mobile / iOS Sticky Header + Horizontal Tabs */}
      <div className="md:hidden sticky top-0 z-40 bg-slate-900/95 backdrop-blur border-b border-slate-800 px-3 pb-2.5 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xl">🏛️</span>
            <div className="min-w-0">
              <h1 className="font-black text-amber-400 text-sm leading-tight truncate">Vaultfinity HQ</h1>
              <span className="text-[10px] text-amber-400/70 font-mono uppercase">Cyber Heist Control</span>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold shrink-0"
          >
            Sign Out
          </button>
        </div>
        <nav className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" style={{ WebkitOverflowScrolling: 'touch' }}>
          {[
            { id: 'overview', label: '📊 Overview', badge: null },
            { id: 'withdrawals', label: '💸 Payouts', badge: withdrawals.length },
            { id: 'deposits', label: '💰 Deposits', badge: null },
            { id: 'users', label: '🥷 Users', badge: null },
            { id: 'campaigns', label: '📢 Missions', badge: null },
            { id: 'broadcast', label: '📣 Broadcast', badge: null },
            { id: 'settings', label: '⚙️ Settings', badge: null },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              className={`shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeTab === item.id
                  ? 'bg-amber-500 text-slate-950 font-extrabold'
                  : 'bg-slate-800/70 text-slate-300 border border-slate-700/60'
              }`}
            >
              <span>{item.label}</span>
              {item.badge !== null && item.badge > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-bold text-[10px]">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* Desktop Sidebar Navigation */}
      <aside className="hidden md:flex w-64 shrink-0 bg-slate-900 border-r border-slate-800 p-4 flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 px-2 py-3 mb-6">
            <span className="text-3xl">🏛️</span>
            <div>
              <h1 className="font-black text-amber-400 text-lg tracking-wide">Vaultfinity</h1>
              <span className="text-[11px] text-amber-400/70 font-mono uppercase font-semibold">Cyber Heist HQ</span>
            </div>
          </div>

          <nav className="space-y-1">
            {[
              { id: 'overview', label: '📊 Heist Overview', badge: null },
              { id: 'withdrawals', label: '💸 Pending Payouts', badge: withdrawals.length },
              { id: 'deposits', label: '💰 Deposits Ledger', badge: null },
              { id: 'users', label: '🥷 Operatives & Telemetry', badge: null },
              { id: 'campaigns', label: '📢 Missions & Ads', badge: null },
              { id: 'broadcast', label: '📣 Heist Broadcasts', badge: null },
              { id: 'settings', label: '⚙️ Security & Settings', badge: null },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as any)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === item.id
                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                <span>{item.label}</span>
                {item.badge !== null && item.badge > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 font-bold text-[10px]">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <button
          onClick={onLogout}
          className="w-full py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-400 text-xs font-bold hover:bg-slate-700 transition-all"
        >
          Sign Out
        </button>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 p-3.5 sm:p-5 md:p-8 overflow-y-auto pb-[max(2rem,env(safe-area-inset-bottom))]">
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black text-slate-100 flex items-center gap-2.5">
                  <span>🏛️</span> Vaultfinity Cyber Heist Command
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Real-time telemetric command for vault cracking operations, operative payrolls, and blockchain reserves.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={loadData}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  🔄 Refresh Telemetry
                </button>
                <button
                  onClick={() => setActiveTab('broadcast')}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition-all shadow-md shadow-amber-500/20"
                >
                  📣 Quick Broadcast
                </button>
              </div>
            </div>

            {/* 8-Card High-Performance Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Card 1: Operatives */}
              <div className="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-5 hover:border-amber-500/30 transition-all">
                <div className="flex items-center justify-between text-xs text-slate-400 uppercase font-bold tracking-wider">
                  <span>🥷 Total Operatives</span>
                  <span className="text-emerald-400 font-mono text-[10px] bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">LIVE</span>
                </div>
                <div className="text-3xl font-black text-slate-100 mt-2 font-mono">
                  {stats?.total_users.toLocaleString() || '0'}
                </div>
                <div className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  Active 24h: {stats?.active_users_24h.toLocaleString() || '0'}
                </div>
              </div>

              {/* Card 2: Vault Gold Stash */}
              <div className="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-5 hover:border-amber-500/30 transition-all">
                <div className="flex items-center justify-between text-xs text-slate-400 uppercase font-bold tracking-wider">
                  <span>🪙 Vault Gold Stash</span>
                  <span className="text-amber-400 text-xs">ORE</span>
                </div>
                <div className="text-3xl font-black text-amber-400 mt-2 font-mono">
                  {((stats?.total_gold_stash || 0) / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })}k
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Mined vault bullion across squad
                </div>
              </div>

              {/* Card 3: Power Grid Reserve */}
              <div className="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-5 hover:border-cyan-500/30 transition-all">
                <div className="flex items-center justify-between text-xs text-slate-400 uppercase font-bold tracking-wider">
                  <span>🔋 Auxiliary Power Grid</span>
                  <span className="text-cyan-400 text-xs">ENERGY</span>
                </div>
                <div className="text-3xl font-black text-cyan-400 mt-2 font-mono">
                  {((stats?.total_energy_kwh || 0) / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })}k <span className="text-sm font-sans font-normal text-slate-400">kWh</span>
                </div>
                <div className="text-[11px] text-cyan-300/80 mt-1">
                  Continuous generator capacity
                </div>
              </div>

              {/* Card 4: Safecrackers in Field */}
              <div className="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-5 hover:border-purple-500/30 transition-all">
                <div className="flex items-center justify-between text-xs text-slate-400 uppercase font-bold tracking-wider">
                  <span>🦾 Active Safecrackers</span>
                  <span className="text-purple-400 text-xs">CREW</span>
                </div>
                <div className="text-3xl font-black text-purple-300 mt-2 font-mono">
                  {stats?.total_safecrackers?.toLocaleString() || '0'}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Hired cyber agents drilling vaults
                </div>
              </div>

              {/* Card 5: Verified Deposits */}
              <div className="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-5 hover:border-emerald-500/30 transition-all">
                <div className="flex items-center justify-between text-xs text-slate-400 uppercase font-bold tracking-wider">
                  <span>💎 Verified Deposits</span>
                  <span className="text-emerald-400 text-xs">USD</span>
                </div>
                <div className="text-3xl font-black text-emerald-400 mt-2 font-mono">
                  ${(stats?.total_deposited_all || 0).toFixed(2)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {stats?.total_deposits_count || 0} on-chain payments received
                </div>
              </div>

              {/* Card 6: Pending Cashouts */}
              <div className="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-5 hover:border-rose-500/30 transition-all">
                <div className="flex items-center justify-between text-xs text-slate-400 uppercase font-bold tracking-wider">
                  <span>💸 Pending Cashouts</span>
                  <span className="text-rose-400 text-xs">QUEUE</span>
                </div>
                <div className="text-3xl font-black text-rose-300 mt-2 font-mono">
                  ${(stats?.pending_withdrawal_value || 0).toFixed(2)}
                </div>
                <div className="text-[11px] text-rose-400/80 mt-1 font-semibold">
                  {withdrawals.length} cashout requests waiting
                </div>
              </div>

              {/* Card 7: Syndicate Commissions */}
              <div className="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-5 hover:border-amber-500/30 transition-all">
                <div className="flex items-center justify-between text-xs text-slate-400 uppercase font-bold tracking-wider">
                  <span>👥 Syndicate Commissions</span>
                  <span className="text-amber-400 text-xs">AFFILIATE</span>
                </div>
                <div className="text-3xl font-black text-amber-300 mt-2 font-mono">
                  ${(stats?.total_syndicate_earned || 0).toFixed(2)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  10% cut earned by recruiters
                </div>
              </div>

              {/* Card 8: Campaign Ad Revenue */}
              <div className="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-5 hover:border-emerald-500/30 transition-all">
                <div className="flex items-center justify-between text-xs text-slate-400 uppercase font-bold tracking-wider">
                  <span>📢 Mission Sponsorships</span>
                  <span className="text-emerald-400 text-xs">ADS</span>
                </div>
                <div className="text-3xl font-black text-emerald-300 mt-2 font-mono">
                  ${(stats?.total_campaign_revenue || 0).toFixed(2)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Sponsored task promotions
                </div>
              </div>
            </div>

            {/* Permanent Escrow Deposit Wallets Card */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/20 border border-amber-500/30 rounded-2xl p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-xl">
                    🛡️
                  </div>
                  <div>
                    <h3 className="font-black text-slate-100 text-sm tracking-wide">
                      Permanent Deposit Escrow Infrastructure
                    </h3>
                    <p className="text-xs text-slate-400">
                      Immutable hardcoded system receiving addresses for all user deposits (Power, Safecrackers, Missions).
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  🔒 IMMUTABLE SYSTEM CORE
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* TON Address */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-cyan-400 flex items-center gap-1.5">
                      <span>💎</span> TON Network (GRAM & USD₮-TON)
                    </span>
                    <a
                      href="https://tonscan.org/address/UQDAqNQO65I06uJT4oxnfQPAQoE3qnMYYSeXtat_fF-JioNR"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[10px] text-cyan-400 hover:underline font-mono"
                    >
                      TONScan ↗
                    </a>
                  </div>
                  <div className="font-mono text-xs text-slate-200 bg-slate-900 p-2.5 rounded-lg border border-slate-800/80 select-all break-all flex items-center justify-between gap-2">
                    <span>UQDAqNQO65I06uJT4oxnfQPAQoE3qnMYYSeXtat_fF-JioNR</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText('UQDAqNQO65I06uJT4oxnfQPAQoE3qnMYYSeXtat_fF-JioNR');
                        toast.success('📋 TON address copied!');
                      }}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-400 font-sans font-bold text-[10px] shrink-0"
                    >
                      Copy
                    </button>
                  </div>
                </div>

                {/* TRON Address */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                      <span>🔴</span> TRON Network (TRX)
                    </span>
                    <a
                      href="https://tronscan.org/#/address/TKuKMQpQVbAfdwzbQm6zxGrfTRdC2ZixVe"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[10px] text-rose-400 hover:underline font-mono"
                    >
                      TRONScan ↗
                    </a>
                  </div>
                  <div className="font-mono text-xs text-slate-200 bg-slate-900 p-2.5 rounded-lg border border-slate-800/80 select-all break-all flex items-center justify-between gap-2">
                    <span>TKuKMQpQVbAfdwzbQm6zxGrfTRdC2ZixVe</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText('TKuKMQpQVbAfdwzbQm6zxGrfTRdC2ZixVe');
                        toast.success('📋 TRON address copied!');
                      }}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-400 font-sans font-bold text-[10px] shrink-0"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Withdrawals Queue Tab */}
        {activeTab === 'withdrawals' && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-100">Pending Withdrawal Approval Queue</h2>
                <p className="text-xs text-slate-400 mt-1">Click on any user name to view their full anti-fraud profile, activity telemetry, and invite history.</p>
              </div>
              <button
                onClick={loadData}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-all"
              >
                🔄 Refresh
              </button>
            </div>

            {withdrawals.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400">
                No pending withdrawal requests. All payouts processed!
              </div>
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-800/80 text-slate-400 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="p-4">User (Click to Inspect)</th>
                      <th className="p-4">Destination Address</th>
                      <th className="p-4">Amount & Asset</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Requested At</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {withdrawals.map((w) => (
                      <tr key={w.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="p-4">
                          <button
                            onClick={() => handleInspectUser({ user_id: w.user_id, username: w.username, telegram_id: w.telegram_id }, w)}
                            className="group flex flex-col items-start text-left focus:outline-none"
                            title="Click to perform full Anti-Fraud inspection"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-100 group-hover:text-amber-400 transition-colors text-sm">
                                {w.first_name || w.username}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/20 text-amber-400 border border-amber-500/30 group-hover:bg-amber-500 group-hover:text-slate-950 transition-all">
                                🔍 Inspect
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400 font-mono">@{w.username}</span>
                          </button>
                        </td>
                        <td className="p-4 font-mono text-slate-300">
                          <div className="flex items-center gap-2">
                            <span className="truncate max-w-[150px] font-mono text-slate-300" title={w.wallet_address}>{w.wallet_address}</span>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(w.wallet_address);
                                toast.success('📋 Destination address copied!');
                              }}
                              className="px-2 py-1 text-[11px] rounded bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 transition-all shrink-0 cursor-pointer font-sans font-bold"
                              title="Copy Destination Address"
                            >
                              📋 Copy
                            </button>
                          </div>
                        </td>
                        <td className="p-4">
                          <span className="font-extrabold text-emerald-400 text-sm">
                            ${w.amount_usd || w.amount_honey} USD ({w.payout_method || 'GRAM'})
                          </span>
                        </td>
                        <td className="p-4">
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-400 border border-amber-500/30 uppercase tracking-wider">
                            {w.status}
                          </span>
                        </td>
                        <td className="p-4 text-slate-400">{new Date(w.created_at).toLocaleString()}</td>
                        <td className="p-4 text-right space-x-2">
                          <button
                            onClick={() => handleApproveWithdrawal(w.id)}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold hover:bg-emerald-400 transition-all shadow-md shadow-emerald-500/20"
                          >
                            Mark Paid
                          </button>
                          <button
                            onClick={() => handleRejectWithdrawal(w.id)}
                            className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30 transition-all"
                          >
                            Reject
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Deposits Ledger Tab */}
        {activeTab === 'deposits' && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
                  <span>💎</span> Real On-Chain Deposits Ledger
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Live verified ledger of all operative deposits (Battery Power Packs, Safecrackers, and Campaign Missions).
                </p>
              </div>
              <button
                onClick={loadDeposits}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-all"
              >
                🔄 Refresh Ledger
              </button>
            </div>

            {/* Deposits Summary Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="text-xs text-slate-400 uppercase font-semibold">Total Verified Deposits</div>
                <div className="text-2xl font-extrabold text-emerald-400 mt-1 font-mono">
                  {depositsTotals.total_count.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">On-chain transactions</div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="text-xs text-slate-400 uppercase font-semibold">Total Deposited Volume</div>
                <div className="text-2xl font-extrabold text-emerald-400 mt-1 font-mono">
                  {depositsTotals.total_gram_deposited.toFixed(2)} GRAM / TON
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">Crypto deposited</div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="text-xs text-slate-400 uppercase font-semibold">USD Equivalent</div>
                <div className="text-2xl font-extrabold text-amber-400 mt-1 font-mono">
                  ${depositsTotals.total_usdt_equivalent.toFixed(2)}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">Real-time valuation</div>
              </div>
            </div>

            {/* Filter and Search */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                {[
                  { id: 'all', label: 'All Deposits' },
                  { id: 'battery', label: '🔋 Battery Packs' },
                  { id: 'safecracker', label: '🥷 Safecrackers' },
                  { id: 'campaign', label: '📢 Campaign Ads' },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setDepositsFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      depositsFilter === f.id
                        ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                        : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="🔍 Search user, Telegram ID, TX hash..."
                  value={depositsSearch}
                  onChange={(e) => setDepositsSearch(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') loadDeposits() }}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500 w-64"
                />
                <button
                  onClick={loadDeposits}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                >
                  Filter
                </button>
              </div>
            </div>

            {/* Deposits Table */}
            {depositsLoading ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
                <div className="inline-block animate-spin text-2xl mb-2">⚡</div>
                <div>Loading verified deposits ledger...</div>
              </div>
            ) : depositsList.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400">
                No deposit transactions found matching criteria.
              </div>
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-800/80 text-slate-400 uppercase text-[11px]">
                    <tr>
                      <th className="p-4">User (Click to Inspect)</th>
                      <th className="p-4">Amount Deposited</th>
                      <th className="p-4">Type / Benefit</th>
                      <th className="p-4">Transaction Hash / Memo</th>
                      <th className="p-4">Date & Time</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {depositsList.map((dep) => (
                      <tr key={dep.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="p-4">
                          <button
                            onClick={() => handleInspectUser({ user_id: dep.user_id, username: dep.username, telegram_id: dep.telegram_id })}
                            className="group flex flex-col items-start text-left focus:outline-none"
                          >
                            <span className="font-bold text-slate-100 group-hover:text-amber-400 transition-colors text-sm">
                              {dep.first_name || dep.username || 'Anonymous'}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">@{dep.username || dep.telegram_id}</span>
                          </button>
                        </td>
                        <td className="p-4">
                          <span className="font-extrabold text-emerald-400 text-sm font-mono bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                            +{dep.amount.toFixed(2)} {dep.currency}
                          </span>
                        </td>
                        <td className="p-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-800 text-slate-300 border border-slate-700">
                            {dep.type.replace('_', ' ')}
                          </span>
                          {dep.description && (
                            <div className="text-[10px] text-slate-400 mt-1 max-w-[200px] truncate" title={dep.description}>
                              {dep.description}
                            </div>
                          )}
                        </td>
                        <td className="p-4 font-mono text-slate-400">
                          {dep.tx_hash ? (
                            <div className="flex items-center gap-1.5">
                              <span className="truncate max-w-[130px]" title={dep.tx_hash}>{dep.tx_hash}</span>
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(dep.tx_hash)
                                  toast.success('Copied TX Hash!')
                                }}
                                className="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 hover:bg-slate-700"
                              >
                                📋
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-600 font-sans italic">Direct Internal</span>
                          )}
                        </td>
                        <td className="p-4 text-slate-400 font-mono text-[11px]">
                          {new Date(dep.created_at).toLocaleString()}
                        </td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => handleInspectUser({ user_id: dep.user_id, username: dep.username, telegram_id: dep.telegram_id })}
                            className="px-3 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30 font-bold transition-all text-xs"
                          >
                            Inspect User
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Users & Anti-Fraud Flags Tab */}
        {activeTab === 'users' && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-black text-slate-100 flex items-center gap-2"><span>🥷</span> Operative Telemetry & Fraud Detection</h2>
                <p className="text-xs text-slate-400 mt-1">Audit heist operatives, inspect cyber drill speeds, syndicate referral networks, and cashout requests.</p>
              </div>
              <div className="text-xs text-slate-400 font-mono bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl">
                Total Matches: <strong className="text-amber-400 font-bold">{usersTotal.toLocaleString()}</strong>
              </div>
            </div>

            {/* Filter / Search Bar */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-6 grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2">
                <input
                  type="text"
                  placeholder="🔍 Search by username, Telegram ID, or name..."
                  value={usersSearch}
                  onChange={(e) => setUsersSearch(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') loadUsers() }}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <select
                  value={usersSort}
                  onChange={(e) => setUsersSort(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                >
                  <option value="deposit_desc">💎 Highest Real Deposits</option>
                  <option value="referrals_desc">👥 Largest Syndicate Crew</option>
                  <option value="ghs_desc">⚡ Highest Drill Speed (GHS)</option>
                  <option value="balance_desc">🪙 Highest Gold / Cash</option>
                  <option value="created_desc">🕒 Newest First</option>
                  <option value="created_asc">📅 Oldest First</option>
                </select>
              </div>

              <div className="flex gap-2">
                <select
                  value={usersStatusFilter}
                  onChange={(e) => setUsersStatusFilter(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                >
                  <option value="">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="banned">Banned</option>
                  <option value="flagged">Flagged</option>
                </select>
                <button
                  onClick={loadUsers}
                  className="px-4 py-2 bg-amber-500 text-slate-950 font-bold rounded-xl text-xs hover:bg-amber-400 transition-all shrink-0"
                >
                  Search
                </button>
              </div>
            </div>

            {/* Users Table */}
            {usersLoading ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
                <span className="animate-spin text-2xl inline-block mb-2">⚡</span>
                <p>Loading user database...</p>
              </div>
            ) : usersList.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400">
                No users found matching query.
              </div>
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-800 text-slate-400 uppercase text-[11px]">
                    <tr>
                      <th className="p-4">Operative</th>
                      <th className="p-4">Telegram ID</th>
                      <th className="p-4">Syndicate Crew</th>
                      <th className="p-4">Drill Rate</th>
                      <th className="p-4">Balance / Gold</th>
                      <th className="p-4">Missions</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {usersList.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="p-4 font-bold text-slate-200">
                          <button
                            onClick={() => handleInspectUser({ user_id: u.id, username: u.username, telegram_id: u.telegram_id })}
                            className="text-left group"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="text-slate-100 group-hover:text-amber-400 transition-colors font-bold text-sm">
                                {u.first_name || u.username}
                              </span>
                              <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-800 text-slate-400 border border-slate-700 group-hover:border-amber-500/50">
                                🔍
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">@{u.username || 'unknown'}</div>
                          </button>
                        </td>
                        <td className="p-4 font-mono text-slate-300">{u.telegram_id}</td>
                        <td className="p-4">
                          <span className={`font-bold px-2 py-0.5 rounded-full text-xs ${u.referral_count > 10 ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 font-extrabold' : 'text-slate-300'}`}>
                            👥 {u.referral_count}
                          </span>
                        </td>
                        <td className="p-4 font-extrabold text-cyan-400">{u.bp.toFixed(2)} GHS</td>
                        <td className="p-4 font-bold text-amber-300 font-mono">${u.honey_balance.toFixed(2)}</td>
                        <td className="p-4">
                          {u.has_completed_mission ? (
                            <span className="text-emerald-400 font-bold">✅ Yes</span>
                          ) : (
                            <span className="text-slate-500">❌ No</span>
                          )}
                        </td>
                        <td className="p-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            u.status === 'banned' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                            u.status === 'flagged' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                            'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          }`}>
                            {u.status || 'active'}
                          </span>
                        </td>
                        <td className="p-4 text-right space-x-2">
                          <button
                            onClick={() => handleInspectUser({ user_id: u.id, username: u.username, telegram_id: u.telegram_id })}
                            className="px-3 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30 font-bold transition-all text-xs"
                          >
                            Inspect Audit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Campaigns & Ads Tab */}
        {activeTab === 'campaigns' && (
          <div>
            <h2 className="text-2xl font-bold text-slate-100 mb-6">Promotional Campaigns</h2>
            <div className="grid grid-cols-1 gap-4">
              {campaigns.map((c) => (
                <div key={c.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-slate-100 text-sm">{c.title}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">{c.description}</p>
                    <a href={c.target_url} target="_blank" rel="noreferrer" className="text-[11px] text-amber-400 hover:underline mt-1 inline-block">
                      {c.target_url}
                    </a>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400">Completed: <strong className="text-emerald-400">{c.completed_count}</strong></div>
                    <div className="text-xs text-slate-400">Reward: <strong className="text-amber-300">+{c.reward_per_user} Gold / Energy</strong></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Broadcast & Spin Tab */}
        {activeTab === 'broadcast' && (
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-slate-100 mb-2">📣 Broadcast & Spin Management</h2>
            <p className="text-slate-400 text-sm mb-6">Broadcast heist announcements, power drops, and syndicate incentives to all operatives.</p>

            <div className="bg-rose-950/40 border border-rose-700/40 rounded-2xl p-5 mb-6">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-extrabold text-rose-300 text-sm mb-1">🔒 Permanent Spin Reset (Server-Side Epoch)</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">Sets epoch to RIGHT NOW in the database. All old referrals will NOT grant spins — only new friends who sign up AFTER this moment give +1 spin. Cross-device, permanent fix — not localStorage based.</p>
                </div>
                <button onClick={handleSpinReset} disabled={spinResetLoading} className="ml-4 shrink-0 px-4 py-2.5 rounded-xl bg-rose-600 text-white font-extrabold text-xs hover:bg-rose-500 disabled:opacity-50 transition-all">
                  {spinResetLoading ? 'Resetting...' : '🔄 Reset Epoch NOW'}
                </button>
              </div>
            </div>

            <div className="mb-4">
              <label className="text-xs font-bold text-slate-400 uppercase block mb-2">Quick Templates</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {SPIN_TEMPLATES.map((t) => (
                  <button key={t.id} onClick={() => { setSelectedTemplate(t); setBroadcastMsg(t.message); setBroadcastBtn(t.button) }}
                    className={`text-left p-3 rounded-xl text-xs font-semibold border transition-all ${selectedTemplate.id === t.id ? 'bg-amber-500/15 border-amber-500/40 text-amber-300' : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-600'}`}>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase block mb-1.5">Message</label>
                <textarea value={broadcastMsg} onChange={(e) => setBroadcastMsg(e.target.value)} rows={6} className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm text-slate-100 font-mono focus:outline-none focus:border-amber-500 resize-none" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1.5">Button Text</label>
                  <input type="text" value={broadcastBtn} onChange={(e) => setBroadcastBtn(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-sm text-slate-100 focus:outline-none focus:border-amber-500" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1.5">Target Telegram ID (blank = all)</label>
                  <input type="text" value={broadcastTarget} onChange={(e) => setBroadcastTarget(e.target.value)} placeholder="e.g. 123456789" className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-sm text-slate-100 focus:outline-none focus:border-amber-500" />
                </div>
              </div>
              <button onClick={handleBroadcast} disabled={broadcastLoading || broadcastStatus?.is_running} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-sm hover:bg-amber-400 disabled:opacity-50 transition-all shadow-lg shadow-amber-500/20">
                {broadcastLoading ? 'Sending...' : broadcastStatus?.is_running ? 'Broadcasting...' : '🚀 Send Broadcast'}
              </button>
              {broadcastStatus && (
                <div className="bg-slate-800 rounded-xl p-3">
                  <div className="flex justify-between text-xs text-slate-300 mb-1.5"><span>{broadcastStatus.message}</span><span className="font-bold text-amber-400">{broadcastStatus.percent || 0}%</span></div>
                  <div className="w-full bg-slate-700 rounded-full h-2"><div className="bg-amber-400 h-2 rounded-full transition-all duration-300" style={{ width: `${broadcastStatus.percent || 0}%` }} /></div>
                  <div className="flex gap-4 mt-2 text-[11px] text-slate-400">
                    <span>✅ Sent: <strong className="text-emerald-400">{broadcastStatus.sent || 0}</strong></span>
                    <span>❌ Failed: <strong className="text-rose-400">{broadcastStatus.failed || 0}</strong></span>
                    <span>📋 Total: <strong className="text-slate-200">{broadcastStatus.total || 0}</strong></span>
                  </div>
                </div>
              )}
            </div>

            {/* Payouts Channel Auto-Mirror Card */}
            <div className="mt-6 bg-slate-900 border border-emerald-500/40 rounded-2xl p-6 shadow-xl relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl">💸</span>
                    <h3 className="text-lg font-bold text-emerald-400">Payouts Channel Auto-Mirror (Live Proofs)</h3>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Scrapes live payout hashes from external source channels and posts branded Vaultfinity heist cashout proofs to your channel.
                  </p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${payoutMirrorConfig.enabled ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'bg-slate-800 text-slate-400'}`}>
                  {payoutMirrorConfig.enabled ? '🟢 Active Watching (45s)' : '⏸️ Disabled'}
                </span>
              </div>

              <form onSubmit={handleSavePayoutMirror} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-bold text-emerald-400 uppercase block mb-1.5">Auto-Mirror Switch</label>
                    <select
                      value={payoutMirrorConfig.enabled ? 'true' : 'false'}
                      onChange={(e) => setPayoutMirrorConfig({ ...payoutMirrorConfig, enabled: e.target.value === 'true' })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-slate-100 font-bold focus:outline-none focus:border-emerald-500"
                    >
                      <option value="false">🔴 Disabled (Don't mirror)</option>
                      <option value="true">🟢 ENABLED (Auto-watch & mirror)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-emerald-400 uppercase block mb-1.5">Source Channel</label>
                    <input
                      type="text"
                      value={payoutMirrorConfig.source_url}
                      onChange={(e) => setPayoutMirrorConfig({ ...payoutMirrorConfig, source_url: e.target.value })}
                      placeholder="https://t.me/s/AiLabRobotPayouts"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-slate-100 font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-emerald-400 uppercase block mb-1.5">Target Vaultfinity Channel</label>
                    <input
                      type="text"
                      value={payoutMirrorConfig.target_channel}
                      onChange={(e) => setPayoutMirrorConfig({ ...payoutMirrorConfig, target_channel: e.target.value })}
                      placeholder="@VaultfinityPayouts or -100..."
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-slate-100 font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex items-center justify-between text-xs text-slate-400">
                  <div className="flex gap-4">
                    <span>Last Synced Post: <strong className="text-amber-400 font-mono">#{payoutMirrorConfig.last_post_id || 0}</strong></span>
                    <span>Status: <strong className={payoutMirrorConfig.enabled ? 'text-emerald-400' : 'text-slate-500'}>{payoutMirrorConfig.enabled ? 'Running' : 'Standby'}</strong></span>
                  </div>
                  <span className="text-[11px] text-emerald-400/80">💡 Ensure bot has Admin "Post Messages" permission in target channel</span>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleTestPayoutMirror}
                    disabled={payoutMirrorTesting}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 border border-cyan-500/40 text-cyan-300 font-bold text-xs hover:bg-slate-700 transition-all"
                  >
                    {payoutMirrorTesting ? '🧪 Sending...' : '🧪 Send Test Proof Post'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSyncPayoutMirror}
                    disabled={payoutMirrorSyncing}
                    className="px-4 py-2.5 rounded-xl bg-emerald-950 border border-emerald-500/60 text-emerald-300 font-bold text-xs hover:bg-emerald-900 transition-all"
                  >
                    {payoutMirrorSyncing ? '⚡ Syncing...' : '⚡ Sync Now'}
                  </button>
                  <button
                    type="submit"
                    disabled={payoutMirrorLoading}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-xs hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20"
                  >
                    {payoutMirrorLoading ? 'Saving...' : '💾 Save Mirror Settings'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* System Settings Tab */}
        {activeTab === 'settings' && (
          <div className="max-w-2xl space-y-6">
            <div>
              <h2 className="text-2xl font-black text-slate-100 flex items-center gap-2">
                <span>⚙️</span> Vaultfinity Economy & Security Settings
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Configure payout thresholds, syndicate referral commission cuts, and view permanent vault parameters.
              </p>
            </div>

            <form onSubmit={handleSaveSettings} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
              <div>
                <label className="text-xs font-bold text-slate-300 uppercase block mb-1.5">
                  Minimum Cashout Threshold (USD)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={settings.min_withdrawal_honey}
                    onChange={(e) => setSettings({ ...settings, min_withdrawal_honey: parseInt(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm text-slate-100 font-bold focus:outline-none focus:border-amber-500"
                  />
                  <span className="text-xs text-slate-400 font-mono shrink-0">$1.00 USD Min</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 uppercase block mb-1.5">
                  Gold Ore Smelting Rate (USD per Gold)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.000001"
                    value={settings.honey_to_usd_rate}
                    onChange={(e) => setSettings({ ...settings, honey_to_usd_rate: parseFloat(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm text-slate-100 font-bold focus:outline-none focus:border-amber-500"
                  />
                  <span className="text-xs text-slate-400 font-mono shrink-0">100k Gold = $1.00</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-300 uppercase block mb-1.5">
                    Tier 1 Syndicate Cut (%)
                  </label>
                  <input
                    type="number"
                    value={settings.tier1_ref_percent}
                    onChange={(e) => setSettings({ ...settings, tier1_ref_percent: parseFloat(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm text-slate-100 font-bold focus:outline-none focus:border-amber-500"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Direct recruit purchases (10%)</p>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-300 uppercase block mb-1.5">
                    Tier 2 Syndicate Cut (%)
                  </label>
                  <input
                    type="number"
                    value={settings.tier2_ref_percent}
                    onChange={(e) => setSettings({ ...settings, tier2_ref_percent: parseFloat(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm text-slate-100 font-bold focus:outline-none focus:border-amber-500"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Second-level squad (2.5%)</p>
                </div>
              </div>

              {/* Permanent Escrow Notice in Settings */}
              <div className="bg-slate-950/70 border border-amber-500/30 rounded-xl p-4 mt-4">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-400 mb-1">
                  <span>🔒</span> Immutable Escrow Wallets (System Level)
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Deposit receiving addresses are locked in core backend configuration and cannot be altered or overwritten from this dashboard, preventing any admin or unauthorized address manipulation.
                </p>
                <div className="mt-2 space-y-1 font-mono text-[11px] text-slate-300">
                  <div>TON: <span className="text-cyan-400 select-all">UQDAqNQO65I06uJT4oxnfQPAQoE3qnMYYSeXtat_fF-JioNR</span></div>
                  <div>TRON: <span className="text-rose-400 select-all">TKuKMQpQVbAfdwzbQm6zxGrfTRdC2ZixVe</span></div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-sm hover:bg-amber-400 transition-all shadow-lg shadow-amber-500/20"
              >
                Save System Configuration
              </button>
            </form>
          </div>
        )}
      </main>

      {/* ========================================================================= */}
      {/* USER AUDIT & ANTI-FRAUD DEEP DIVE MODAL */}
      {/* ========================================================================= */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-2xl w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            {/* Close Button */}
            <button
              onClick={() => { setModalOpen(false); setSelectedUser(null); setSelectedWithdrawalContext(null); }}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-slate-100 hover:bg-slate-700 flex items-center justify-center font-bold text-sm transition-all"
            >
              ✕
            </button>

            {inspectLoading ? (
              <div className="py-16 text-center text-slate-400">
                <span className="animate-spin text-3xl inline-block mb-3">🔍</span>
                <p className="font-bold text-slate-200">Analyzing User & Running Anti-Fraud Verification...</p>
                <p className="text-xs text-slate-500 mt-1">Checking blockchain addresses, referral trees, and telemetry</p>
              </div>
            ) : selectedUser ? (
              <div>
                {/* Header Profile */}
                <div className="flex items-center gap-4 border-b border-slate-800 pb-5 mb-5">
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-2xl font-black text-amber-400 shrink-0">
                    {(selectedUser.first_name || selectedUser.username || 'U')[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xl font-black text-slate-100 truncate">
                        {selectedUser.first_name || selectedUser.username}
                      </h3>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                        selectedUser.status === 'banned' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                        selectedUser.status === 'flagged' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                        'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      }`}>
                        {selectedUser.status || 'active'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-400 mt-0.5">
                      <span>@{selectedUser.username}</span>
                      <span>•</span>
                      <span className="font-mono">TG ID: {selectedUser.telegram_id}</span>
                      {selectedUser.language && (
                        <>
                          <span>•</span>
                          <span className="uppercase text-[10px] bg-slate-800 px-1.5 py-0.2 rounded text-slate-300 font-bold">
                            🌐 {selectedUser.language}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Anti-Fraud Legitimacy Verdict Banner */}
                {(() => {
                  const audit = getLegitimacyScore(selectedUser)
                  return (
                    <div className={`p-4 rounded-2xl border mb-5 ${audit.badgeClass}`}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">🛡️</span>
                          <span className="font-extrabold text-sm tracking-wide">{audit.verdict}</span>
                        </div>
                        <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-slate-900/60 border border-white/10">
                          Score: {audit.score}/100
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 mt-2">
                        {audit.reasons.map((r, i) => (
                          <div key={i} className="text-[11px] font-semibold flex items-center gap-1.5 opacity-90">
                            <span>{r}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })()}

                {/* Key Telemetry Metrics Grid */}
                <div className="grid grid-cols-3 gap-3 mb-5">
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Syndicate Recruits</div>
                    <div className="text-xl font-extrabold text-amber-400 mt-1">👥 {selectedUser.referral_count}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Direct squad operatives</div>
                  </div>

                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Drill Hashrate</div>
                    <div className="text-xl font-extrabold text-cyan-400 mt-1">⚡ {selectedUser.bp.toFixed(2)} GHS</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Permanent rate</div>
                  </div>

                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Vault Balance</div>
                    <div className="text-xl font-extrabold text-emerald-400 mt-1">${selectedUser.honey_balance.toFixed(2)}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Available for cashout</div>
                  </div>
                </div>

                {/* Audit Checklist & Registration */}
                <div className="bg-slate-950/50 border border-slate-800 rounded-2xl p-4 mb-5 space-y-2.5 text-xs">
                  <div className="font-extrabold text-slate-300 uppercase tracking-wider text-[10px] mb-1">
                    🔍 Activity & Bot Detection Signals
                  </div>

                  <div className="flex justify-between items-center py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Account Registered:</span>
                    <span className="font-mono text-slate-200">
                      {new Date(selectedUser.created_at).toLocaleString()} ({Math.floor((Date.now() - new Date(selectedUser.created_at).getTime()) / (1000 * 60 * 60 * 24))} days ago)
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Missions & Channel Follows:</span>
                    <span className={selectedUser.has_completed_mission ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                      {selectedUser.has_completed_mission ? '✅ Completed & Verified' : '❌ Not Completed'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Vault Extraction Activity:</span>
                    <span className={selectedUser.has_collected ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                      {selectedUser.has_collected ? '✅ Active Operative (Drilling)' : '❌ Never Drilled'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1">
                    <span className="text-slate-400">User UUID:</span>
                    <span className="font-mono text-[11px] text-slate-500 select-all">{selectedUser.id}</span>
                  </div>
                </div>

                {/* Withdrawal Context If Inspecting from Queue */}
                {selectedWithdrawalContext && (
                  <div className="bg-amber-950/20 border border-amber-500/30 rounded-2xl p-4 mb-5">
                    <div className="font-extrabold text-amber-400 text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <span>💸 Pending Withdrawal Request</span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Requested Amount:</span>
                        <span className="font-extrabold text-emerald-400">
                          ${selectedWithdrawalContext.amount_usd || selectedWithdrawalContext.amount_honey} USD ({selectedWithdrawalContext.payout_method || 'GRAM'})
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block mb-1">Destination Address:</span>
                        <div className="flex items-center gap-2 bg-slate-950 p-2 rounded-xl border border-slate-800 font-mono text-[11px] text-slate-200">
                          <span className="truncate flex-1 select-all">{selectedWithdrawalContext.wallet_address}</span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(selectedWithdrawalContext.wallet_address);
                              toast.success('📋 Copied address!');
                            }}
                            className="px-2 py-0.5 bg-amber-500 text-slate-950 font-bold rounded text-[10px]"
                          >
                            Copy
                          </button>
                          <a
                            href={`https://tonscan.org/address/${selectedWithdrawalContext.wallet_address}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2 py-0.5 bg-slate-800 text-amber-400 font-bold rounded text-[10px] hover:bg-slate-700"
                          >
                            TONScan ↗
                          </a>
                        </div>
                      </div>
                    </div>

                    {selectedWithdrawalContext.status === 'pending' && (
                      <div className="flex gap-2 mt-4">
                        <button
                          onClick={() => handleApproveWithdrawal(selectedWithdrawalContext.id)}
                          className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-xs hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20"
                        >
                          ✅ Approve & Mark Paid
                        </button>
                        <button
                          onClick={() => handleRejectWithdrawal(selectedWithdrawalContext.id)}
                          className="px-4 py-2.5 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 text-xs font-bold transition-all"
                        >
                          ❌ Reject Payout
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* User Status Moderation Controls */}
                <div className="flex items-center justify-between border-t border-slate-800 pt-4">
                  <div className="text-xs text-slate-400">Account Moderation:</div>
                  <div className="flex gap-2">
                    {selectedUser.status !== 'active' && (
                      <button
                        onClick={() => handleUpdateStatus(selectedUser.id, 'active')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold hover:bg-emerald-500/30 transition-all"
                      >
                        Set Active
                      </button>
                    )}
                    {selectedUser.status !== 'flagged' && (
                      <button
                        onClick={() => handleUpdateStatus(selectedUser.id, 'flagged')}
                        className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold hover:bg-amber-500/30 transition-all"
                      >
                        Flag Account
                      </button>
                    )}
                    {selectedUser.status !== 'banned' && (
                      <button
                        onClick={() => handleUpdateStatus(selectedUser.id, 'banned')}
                        className="px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold hover:bg-rose-500/30 transition-all"
                      >
                        🚫 Ban User
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-slate-400">User profile not found.</div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
