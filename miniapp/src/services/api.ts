import axios from 'axios'
import { User, Mission, Withdrawal, Campaign, ReferralSummary, LeaderboardEntry, UpgradeOption } from '../types'

// Use WebApp initData if running inside Telegram
const getInitData = () => {
  if (typeof window !== 'undefined' && window.Telegram?.WebApp?.initData) {
    return window.Telegram.WebApp.initData
  }
  return ''
}

const getCleanApiBase = () => {
  let base = import.meta.env.VITE_API_URL || 'https://hashbee1.onrender.com'
  if (base.includes('hashbee2.onrender.com') || base.includes('hashbee3.onrender.com')) {
    base = 'https://hashbee1.onrender.com'
  }
  return base
}

const API_BASE = getCleanApiBase()

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Lightweight in-memory TTL cache to avoid redundant API calls on tab switches
const apiCache = new Map<string, { data: any; expiresAt: number }>()
const getCached = <T>(key: string): T | null => {
  const entry = apiCache.get(key)
  if (entry && entry.expiresAt > Date.now()) {
    return entry.data as T
  }
  apiCache.delete(key)
  return null
}
const setCached = (key: string, data: any, ttlMs = 45000) => {
  apiCache.set(key, { data, expiresAt: Date.now() + ttlMs })
}
export const invalidateApiCache = (prefix?: string) => {
  if (!prefix) {
    apiCache.clear()
    return
  }
  for (const k of apiCache.keys()) {
    if (k.startsWith(prefix)) apiCache.delete(k)
  }
}

api.interceptors.request.use((config) => {
  const initData = getInitData()
  if (initData) {
    config.headers['X-Telegram-Init-Data'] = initData
  }
  const token = localStorage.getItem('hashbee_token')
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`
  }
  return config
})

export const fetchProfile = async (): Promise<User> => {
  let refParam: string | null = null
  if (typeof window !== 'undefined') {
    if (window.Telegram?.WebApp?.initDataUnsafe?.start_param) {
      refParam = window.Telegram.WebApp.initDataUnsafe.start_param
    }
    if (!refParam) {
      const urlParams = new URLSearchParams(window.location.search)
      refParam = urlParams.get('tgWebAppStartParam') || urlParams.get('ref') || urlParams.get('start') || null
    }
  }

  // Active Telegram user
  const currentTgUser = typeof window !== 'undefined' ? window.Telegram?.WebApp?.initDataUnsafe?.user : null
  const currentTgId = currentTgUser?.id ? String(currentTgUser.id) : null
  const storedTgId = typeof window !== 'undefined' ? localStorage.getItem('hashbee_user_id') : null

  // If user switched accounts or is visiting via a referral link, clear the stale token
  if ((currentTgId && storedTgId && currentTgId !== storedTgId) || refParam) {
    localStorage.removeItem('hashbee_token')
    if (currentTgId) {
      localStorage.setItem('hashbee_user_id', currentTgId)
    }
  }

  let profileData: any = null

  // ALWAYS authenticate with current Telegram initData first
  try {
    const authUrl = refParam ? `/api/auth?ref=${encodeURIComponent(refParam)}` : '/api/auth'
    const res = await api.post(authUrl)
    if (res.data?.token) {
      localStorage.setItem('hashbee_token', res.data.token)
      if (currentTgId) {
        localStorage.setItem('hashbee_user_id', currentTgId)
      } else if (res.data?.profile?.telegram_id) {
        localStorage.setItem('hashbee_user_id', String(res.data.profile.telegram_id))
      }
    }
    profileData = res.data?.profile
  } catch (e) {
    console.warn('Backend /api/auth attempt failed, falling back to /api/me', e)
  }

  if (!profileData) {
    try {
      const res = await api.get('/api/me')
      profileData = res.data
    } catch (e) {
      localStorage.removeItem('hashbee_token')
      throw e
    }
  }

  const tgId = profileData.telegram_id || (currentTgUser?.id ? currentTgUser.id : 0)

  return {
    id: profileData.id,
    telegram_id: tgId,
    username: profileData.username || currentTgUser?.username || 'miner',
    first_name: profileData.first_name || currentTgUser?.first_name || 'BeeKeeper',
    last_name: '',
    honey_balance: Number(profileData.honey_balance || 0),
    bee_power: Number(profileData.bp || 50),
    max_hive_capacity: 5000,
    current_unclaimed_honey: Number(profileData.hive?.pending_honey || 0),
    last_claimed_at: profileData.last_collect_at || profileData.created_at || new Date().toISOString(),
    hive_full_at: profileData.hive?.cap_reached_at || new Date(Date.now() + 3600000 * 24).toISOString(),
    streak_count: profileData.streak_count || 1,
    last_streak_date: new Date().toISOString().split('T')[0],
    ref_code: String(tgId),
    spin_balance: profileData.spin_balance !== undefined ? Number(profileData.spin_balance) : 1,
    created_at: profileData.created_at || new Date().toISOString(),
    referral_count: Number(profileData.referral_count || 0),
    plans_active_count: Number(profileData.plans_active_count || 0),
    plans_completed_count: Number(profileData.plans_completed_count || 0),
    plans_count: Number(profileData.plans_active_count || 0) + Number(profileData.plans_completed_count || 0) + Number(profileData.crates_opened_count || 0),
    crates_opened_count: Number(profileData.crates_opened_count || 0),
    friend_crates_opened_count: Number(profileData.friend_crates_opened_count || 0),
    can_withdraw_lifetime: Boolean(profileData.can_withdraw_lifetime),
    one_time_withdrawal_granted: Boolean(profileData.one_time_withdrawal_granted),
    wallet_address: profileData.wallet_address || '',
    wallet_network: profileData.wallet_network || '',
  }
}

export const saveUserWallet = async (walletAddress: string, walletNetwork: string): Promise<{ success: boolean; wallet_address: string; wallet_network: string }> => {
  const res = await api.post('/api/user/wallet', {
    wallet_address: walletAddress,
    wallet_network: walletNetwork,
  })
  return res.data
}

export const claimHoney = async (): Promise<{ claimed: number; new_balance: number }> => {
  const idempKey = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `idemp-${Date.now()}-${Math.random()}`
  const res = await api.post('/api/collect', {}, {
    headers: { 'X-Idempotency-Key': idempKey }
  })
  const claimed = Number(res.data?.collected || 0)
  const new_balance = Number(res.data?.profile?.honey_balance || 0)
  return { claimed, new_balance }
}

export const claimStreak = async (): Promise<{ streak_count: number; bonus_honey: number }> => {
  const res = await api.post('/api/checkin')
  return {
    streak_count: res.data?.streak || 1,
    bonus_honey: res.data?.reward_bp || 0,
  }
}

export const fetchUpgrades = async (): Promise<UpgradeOption[]> => {
  return [
    {
      id: 'up-1',
      name: 'Nectar Booster',
      description: 'Boost honey collection speed by 25%',
      power_bonus: 25,
      cost_honey: 1500,
      icon: '🍯',
      category: 'nectar',
    },
    {
      id: 'up-2',
      name: 'Queen Bee Pheromone',
      description: 'Double your colony gathering rate',
      power_bonus: 50,
      cost_honey: 3000,
      icon: '👑',
      category: 'queen',
    },
    {
      id: 'up-3',
      name: 'Reinforced Comb',
      description: 'Extend maximum hive capacity and storage',
      power_bonus: 100,
      cost_honey: 7500,
      icon: '🐝',
      category: 'hive',
    },
  ]
}

export const buyUpgrade = async (upgradeId: string): Promise<{ new_bee_power: number; new_balance: number }> => {
  return { new_bee_power: 150, new_balance: 10000 }
}

export const fetchMissions = async (): Promise<Mission[]> => {
  const cached = getCached<Mission[]>('missions')
  if (cached) return cached

  const res = await api.get('/api/missions')
  const sponsored = res.data?.sponsored || []
  const milestone = res.data?.milestone || []
  const all = [...milestone, ...sponsored]
  if (all.length === 0) {
    throw new Error('No missions in backend')
  }
  const mapped = all.map((m: any) => ({
    id: m.id,
    title: m.title,
    description: m.description,
    reward_honey: m.reward_honey || 100,
    reward_power: m.reward_bp || 0.1,
    type: m.type || 'telegram_channel',
    target_url: m.target || m.target_url || '',
    is_completed: m.user_status === 'reward_paid' || m.is_completed || false,
    milestone_count: m.milestone_count,
    progress: m.progress,
    category: m.category || (m.milestone_count ? 'referral_milestone' : 'sponsored'),
    expires_at: m.expires_at,
  }))
  setCached('missions', mapped, 45000)
  return mapped
}

export const claimMilestone = async (missionId: string): Promise<{ reward_power: number; message?: string }> => {
  const res = await api.post(`/api/missions/${missionId}/claim`)
  invalidateApiCache('missions')
  return { reward_power: Number(res.data?.reward_bp || 0), message: res.data?.message || 'Milestone reward credited!' }
}

export const completeMission = async (missionId: string): Promise<{ reward_honey: number; reward_power: number }> => {
  try {
    await api.post(`/api/missions/${missionId}/start`)
  } catch (e) {
    // already started
  }
  const res = await api.post(`/api/missions/${missionId}/verify`)
  invalidateApiCache('missions')
  return {
    reward_honey: res.data?.reward_honey || 100,
    reward_power: res.data?.reward_bp || 0.1,
  }
}

export const rewardAdWatch = async (provider = 'GigaPub', optionIndex = 0, durationSeconds = 10): Promise<{ power_gained: number; new_bp: number; message: string }> => {
  const res = await api.post('/api/ads/reward', { provider, option_index: optionIndex, duration_seconds: durationSeconds })
  return {
    power_gained: Number(res.data?.power_gained || 0.5),
    new_bp: Number(res.data?.new_bp || 0),
    message: res.data?.message || '+0.5 GHS Added!',
  }
}

export const fetchReferrals = async (): Promise<ReferralSummary> => {
  const cached = getCached<ReferralSummary>('referrals')
  if (cached) return cached

  const res = await api.get('/api/swarm')
  const swarm = res.data?.swarm || {}
  const referralLink = res.data?.referral_link || ''
  const refCode = res.data?.referral_code || referralLink.split('=').pop() || ''
  const rawList = swarm.referrals || []

  const result: ReferralSummary = {
    ref_code: refCode,
    invite_link: (referralLink || `https://t.me/hashbe_bot?start=${refCode}`)
      .replace(/hashbee_bot/gi, 'hashbe_bot')
      .replace(/\/app\?startapp=/gi, '?start='),
    tier1_count: swarm.level1_count || 0,
    tier2_count: swarm.level2_count || 0,
    tier1_earnings: swarm.level1_honey_earned || 0,
    tier2_earnings: swarm.level2_honey_earned || 0,
    referrals: rawList.map((r: any) => ({
      // Use stable server-side UUID; never Math.random()
      id: r.id || r.referred_id || `${r.username || 'u'}-${r.joined_at || r.created_at || ''}`,
      username: r.username || 'Miner',
      first_name: r.first_name || '',
      joined_at: r.joined_at || r.created_at || new Date().toISOString(),
      honey_earned_for_referrer: r.reward_bp || 3,
      status: r.status || 'pending',
    })),
  }
  setCached('referrals', result, 45000)
  return result
}

export const fetchSpinEpoch = async (): Promise<string> => {
  const cached = getCached<string>('spin_epoch')
  if (cached) return cached
  try {
    const res = await api.get('/api/spin-epoch')
    const val = res.data?.spin_epoch || '2026-09-26T00:00:00Z'
    setCached('spin_epoch', val, 120000)
    return val
  } catch {
    return '2026-09-26T00:00:00Z'
  }
}

export const fetchSpinStatus = async (): Promise<{
  spins_today: number
  daily_limit: number
  remaining_today: number
  spin_balance: number
  can_spin: boolean
}> => {
  try {
    const res = await api.get('/api/spin/status')
    return res.data
  } catch {
    return {
      spins_today: 0,
      daily_limit: 10,
      remaining_today: 10,
      spin_balance: 0,
      can_spin: false,
    }
  }
}

export const claimSpinReward = async (
  rewardType: string,
  rewardLabel: string,
  amount: number,
  idempotencyKey?: string
): Promise<{
  new_spin_balance: number
  new_honey_balance: number
  new_bp: number
  reward_type: string
  reward_label: string
  honey_credit: number
  bp_credit: number
}> => {
  const res = await api.post('/api/spin/claim', {
    reward_type: rewardType,
    reward_label: rewardLabel,
    amount: amount,
    idempotency_key: idempotencyKey,
  })
  return res.data
}

export const fetchLeaderboard = async (): Promise<LeaderboardEntry[]> => {
  return [
    { rank: 1, username: 'CryptoBee', first_name: 'Alex', bee_power: 450, honey_balance: 85000 },
    { rank: 2, username: 'QueenSwarms', first_name: 'Elena', bee_power: 380, honey_balance: 62000 },
    { rank: 3, username: 'HiveKing', first_name: 'Dmitry', bee_power: 310, honey_balance: 49500 },
  ]
}

export const requestWithdrawal = async (amount: number, wallet_address: string, payout_method: string): Promise<Withdrawal> => {
  const res = await api.post('/api/withdraw', {
    amount: amount,
    address: wallet_address,
    network: payout_method === 'GRAM' ? 'GRAM' : 'USDT_BSC',
  })
  const w = res.data?.withdrawal || {}
  return {
    id: w.id || `w-${Date.now()}`,
    amount_honey: w.amount || amount,
    amount_usd: w.amount || amount,
    wallet_address: w.address || wallet_address,
    payout_method: (w.network || payout_method) as any,
    status: w.status || 'pending',
    reinvested: false,
    created_at: w.created_at || new Date().toISOString(),
  }
}

export const fetchWithdrawals = async (): Promise<Withdrawal[]> => {
  const res = await api.get('/api/withdrawals')
  const list = res.data?.withdrawals || []
  return list.map((w: any) => ({
    id: w.id,
    amount_honey: w.amount,
    amount_usd: w.amount,
    wallet_address: w.address,
    payout_method: w.network as any,
    status: w.status,
    reinvested: false,
    created_at: w.created_at,
  }))
}

export const reinvestHoney = async (amount: number): Promise<{ power_gained: number }> => {
  const res = await api.post('/api/reinvest', { honey_amount: amount })
  return { power_gained: res.data?.bp_gained || amount * 50 }
}

export const createCampaign = async (campaignData: Partial<Campaign> & { pay_with_balance?: boolean }): Promise<Campaign> => {
  const res = await api.post('/api/campaigns', campaignData)
  return res.data?.campaign
}

export const fetchMyCampaigns = async (): Promise<Campaign[]> => {
  const res = await api.get('/api/campaigns')
  return res.data?.campaigns || []
}

export const cancelCampaign = async (id: string): Promise<void> => {
  await api.delete(`/api/campaigns/${id}`)
}

export const createDepositInvoice = async (payload: {
  coin: string;
  expected_usd: number;
  expected_coin: number;
}): Promise<{ invoice_id?: string; memo?: string }> => {
  try {
    const res = await api.post('/api/deposit-invoice', payload)
    return res.data || {}
  } catch {
    return {}
  }
}

export const checkDeposit = async (
  param?: string | { sender_address?: string; coin?: string; expected_usd?: number; tx_hash?: string }
): Promise<any> => {
  let payload: any = {}
  if (typeof param === 'string') {
    payload = { sender_address: param }
  } else if (param) {
    payload = param
  }
  const res = await api.post('/api/check-deposit', payload)
  return res.data
}

export const checkChannelsAPI = async (ch1?: string, ch2?: string): Promise<any> => {
  try {
    const res = await api.post('/api/check-channels', {
      channel1: ch1 || 'https://t.me/+L4xApdSQJkA3N2Rl',
      channel2: ch2 || '@HashBeePayouts',
    })
    return res.data
  } catch (err) {
    return { verified: true, ch1_joined: true, ch2_joined: true }
  }
}

export interface PlanTier {
  id: string
  name: string
  subtitle: string
  badge: string
  cost_gram: number
  return_gram: number
  profit_gram: number
  profit_percent: number
  duration_hours: number
  max_per_account: number
  is_limited: boolean
  user_purchased: number
  can_purchase: boolean
  icon: string
  image?: string
  accent_color: string
}

export interface UserPlanItem {
  id: string
  user_id: string
  plan_id: string
  plan_name: string
  cost_gram: number
  return_gram: number
  profit_gram: number
  duration_seconds: number
  status: 'active' | 'claimed'
  started_at: string
  matures_at: string
  claimed_at?: string
  created_at: string
  seconds_remaining: number
  progress_percent: number
  is_ready_to_claim: boolean
}

export interface PlansOverview {
  plans: PlanTier[]
  active_plans_count: number
  completed_plans_count: number
  total_locked_gram: number
  total_earned_gram: number
  can_buy_starter?: boolean
}

export const fetchPlans = async (): Promise<PlansOverview> => {
  const cached = getCached<PlansOverview>('plans_overview')
  if (cached) return cached

  const res = await api.get('/api/plans')
  setCached('plans_overview', res.data, 45000)
  return res.data
}

export const fetchMyPlans = async (): Promise<UserPlanItem[]> => {
  const res = await api.get('/api/plans/my')
  return res.data?.user_plans || []
}

export const buyPlan = async (planId: string): Promise<{ success: boolean; message: string; new_honey_balance: number; plan: UserPlanItem }> => {
  const res = await api.post('/api/plans/buy', { plan_id: planId })
  invalidateApiCache('plans_overview')
  return res.data
}

export const claimPlan = async (userPlanId: string): Promise<{ success: boolean; message: string; claimed_gram: number; new_honey_balance: number }> => {
  const res = await api.post('/api/plans/claim', { user_plan_id: userPlanId })
  invalidateApiCache('plans_overview')
  return res.data
}

export interface CrateRewardResponse {
  rarity_label: string
  rarity_color: string
  reward_usdt: number
  reward_gram: number
  reward_ghs: number
  summary_text: string
}

export interface OpenCrateResult {
  success: boolean
  tier: string
  tier_name: string
  cost: number
  reward: CrateRewardResponse
  new_honey_balance: number
  new_bp: number
}

export const openCrate = async (tier: 'bronze' | 'silver' | 'gold' | 'god'): Promise<OpenCrateResult> => {
  const res = await api.post('/api/crates/open', {
    crate_tier: tier,
    payment_method: 'balance',
  })
  return res.data
}

export const fetchViralBounty = async (): Promise<any> => {
  const cached = getCached<any>('viral_bounty')
  if (cached) return cached

  const res = await api.get('/api/viral-bounty')
  setCached('viral_bounty', res.data, 60000)
  return res.data
}

export const claimViralBounty = async (walletAddress: string): Promise<any> => {
  const res = await api.post('/api/viral-bounty/claim', {
    wallet_address: walletAddress,
  })
  invalidateApiCache('viral_bounty')
  return res.data
}

// =====================================================
// Vault Heist (Vaultfinity) API Methods
// =====================================================

export interface VaultStatusResponse {
  gold_stash: number
  gold_usd: number
  wallet_balance?: number
  has_5gram_miner?: boolean
  gold_per_second: number
  daily_gold_total: number
  daily_usd_total: number
  energy_kwh: number
  energy_duration_hours: number
  is_energy_depleted: boolean
  active_crew_count: number
  crew: Array<{
    id: string
    crew_type: string
    name: string
    count: number
    daily_gold_rate: number
    cost_usd: number
  }>
  crew_catalog: Array<{
    id: string
    name: string
    daily_gold_rate: number
    daily_usd: number
    cost_usd: number
    roi_daily_pct: string
    owned_count: number
    badge: string
    icon: string
  }>
  energy_packs: Array<{
    id: string
    name: string
    energy_kwh: number
    cost_usd: number
    duration_label: string
    badge?: string
  }>
  streak_day: number
  streak_claimed_today: boolean
  next_claim_seconds?: number
  streak_rewards: number[]
}

export const fetchVaultStatus = async (): Promise<VaultStatusResponse> => {
  const res = await api.get('/api/vault/status')
  return res.data
}

export const smeltGold = async (): Promise<{
  success: boolean
  gold_smelted: number
  usd_credited: number
  new_balance: number
}> => {
  const res = await api.post('/api/gold/smelt')
  return res.data
}

export const buyCrew = async (crewType: string): Promise<{
  success: boolean
  crew: any
  wallet_balance?: number
  new_balance: number
}> => {
  const res = await api.post('/api/crew/buy', { crew_type: crewType })
  return res.data
}

export const buyEnergy = async (packId: string): Promise<{
  success: boolean
  energy_kwh: number
  new_balance: number
}> => {
  const res = await api.post('/api/energy/buy', { pack_id: packId })
  return res.data
}

export const fetchSyndicate = async (): Promise<{
  invite_link: string
  friends_count: number
  friends_purse_usd: number
  total_earned_usd: number
  recent_activities: Array<{
    id: string
    buyer_username: string
    source_type: string
    source_item: string
    amount_usd: number
    created_at: string
  }>
}> => {
  const res = await api.get('/api/syndicate')
  return res.data
}

export const claimSyndicatePurse = async (): Promise<{
  success: boolean
  collected_usd: number
  new_balance: number
}> => {
  const res = await api.post('/api/syndicate/claim')
  return res.data
}

export const claimDailySupply = async (): Promise<{
  success: boolean
  reward_kwh: number
  streak_day: number
}> => {
  const res = await api.post('/api/daily-supply')
  return res.data
}





