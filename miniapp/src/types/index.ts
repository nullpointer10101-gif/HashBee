export interface User {
  id: string
  telegram_id: number
  username: string
  first_name: string
  last_name: string
  honey_balance: number
  wallet_balance?: number
  has_5gram_miner?: boolean
  bee_power: number
  max_hive_capacity: number
  current_unclaimed_honey: number
  last_claimed_at: string
  hive_full_at: string
  streak_count: number
  last_streak_date: string
  ref_code: string
  referrer_id?: string
  spin_balance?: number
  status?: string
  referral_count?: number
  plans_active_count?: number
  plans_completed_count?: number
  plans_count?: number
  crates_opened_count?: number
  friend_crates_opened_count?: number
  can_withdraw_lifetime?: boolean
  one_time_withdrawal_granted?: boolean
  wallet_address?: string
  wallet_network?: string
  created_at: string
}

export interface UpgradeOption {
  id: string
  name: string
  description: string
  power_bonus: number
  cost_honey: number
  icon: string
  category: 'nectar' | 'queen' | 'hive'
}

export interface Mission {
  id: string
  title: string
  description?: string
  reward_honey?: number
  reward_power: number
  reward_bp?: number
  type: string
  target_url?: string
  target?: string
  is_completed: boolean
  status?: string
  is_official?: boolean
  sort_order?: number
  expires_at?: string
  milestone_count?: number
  progress?: number
  category?: string
}

export interface Withdrawal {
  id: string
  amount_honey: number
  amount_usd: number
  wallet_address: string
  payout_method: 'TON' | 'STARS' | 'CRYPTO'
  status: 'pending' | 'approved' | 'rejected' | 'completed'
  reinvested: boolean
  created_at: string
}

export interface Campaign {
  id: string
  owner_user_id?: string
  title: string
  type: 'link' | 'channel' | 'group' | 'bot' | string
  target: string
  total_completions: number
  done_completions: number
  reward_bp: number
  cost: number
  status: 'waiting_for_payment' | 'active' | 'finished' | 'pending' | 'cancelled' | string
  payment_memo?: string
  created_at: string
}

export interface ReferralSummary {
  ref_code: string
  invite_link: string
  tier1_count: number
  tier2_count: number
  tier1_earnings: number
  tier2_earnings: number
  referrals: {
    id: string
    username: string
    first_name: string
    joined_at: string
    honey_earned_for_referrer: number
    status?: 'pending' | 'active' | string
  }[]
}

export interface LeaderboardEntry {
  rank: number
  username: string
  first_name: string
  bee_power: number
  honey_balance: number
}

export interface ViralBountyRequest {
  id: string
  user_id: string
  wallet_address: string
  payment_memo: string
  fee_gram: number
  payout_gram: number
  fee_paid: boolean
  status: 'waiting_fee' | 'paid' | 'completed' | string
  created_at: string
}

export interface ViralBountyInfo {
  campaign_start: string
  user_created_at: string
  deadline: string
  seconds_remaining: number
  is_expired: boolean
  referrals_count: number
  min_referrals_target: number
  reward_per_referral: number
  current_gram: number
  target_gram: number
  can_claim: boolean
  fee_gram: number
  deposit_wallet: string
  existing_request?: ViralBountyRequest | null
}


declare global {
  interface Window {
    show_11894371?: (type?: string) => Promise<void> | void
    adexiumWidget?: any
    AdexiumWidget?: any
    TGAdsWidget?: any
    MiniAds?: any
    miniAdsController?: any
    Telegram?: any
  }
}
