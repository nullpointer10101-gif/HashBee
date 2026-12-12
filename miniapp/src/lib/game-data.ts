export type TabId = 'vault' | 'market' | 'tasks' | 'wallet' | 'syndicate';

export type SafecrackerId =
  | 'overlord_50'
  | 'commander_30'
  | 'infiltrator_20'
  | 'boss'
  | 'infiltrator'
  | 'specialist'
  | 'rookie';

export interface SafecrackerUnit {
  id: SafecrackerId;
  name: string;
  roleTitle: string;
  roiBadge: string;
  isHot?: boolean;
  goldPerDay: number;
  usdPerDay: number;
  priceUsd: number;
  powerPerDay: number; // kWh consumed per day
  accentColor: string;
}

export interface BatteryPackItem {
  id: 'pack' | 'plasma' | 'reactor';
  name: string;
  kwhAmount: number;
  durationLabel: string;
  priceUsd: number;
  bestValue?: boolean;
}

export interface DailyMilestone {
  day: number;
  kwh: number;
  label: string;
  claimed: boolean;
  claimable?: boolean;
  bonusTag?: string;
}

export type CryptoSymbol = 'GRAM' | 'USDT' | 'TRX';

export interface CryptoAssetConfig {
  symbol: CryptoSymbol;
  name: string;
  network: string;
  ratePerUsd: number; // how many coins per $1 USD
  minUsd: number;
  depositAddress: string;
  addressPrefix: string;
}

export interface WalletTransaction {
  id: string;
  type: 'Top-up' | 'Withdraw';
  date: string;
  coinAmount: string;
  coinSymbol: CryptoSymbol;
  usdValue: number;
  status: 'Credited' | 'Completed' | 'Processing';
}

export interface AffiliateMember {
  id: string;
  username: string;
  year: string;
  joinedAgo: string;
  earnedUsd: number;
  crewSize: number;
}

export const SAFECRACKERS: SafecrackerUnit[] = [
  {
    id: 'overlord_50',
    name: 'Apex Vault Overlord',
    roleTitle: 'Autonomous quantum cipher drill & massive gold extractor',
    roiBadge: '👑 50%/day',
    isHot: true,
    goldPerDay: 2500000,
    usdPerDay: 25.00,
    priceUsd: 50.00,
    powerPerDay: 2500000,
    accentColor: '#f59e0b',
  },
  {
    id: 'commander_30',
    name: 'Cyber Heist Commander',
    roleTitle: 'Multi-vector plasma core demolition & heavy vault drill',
    roiBadge: '🔥 45%/day',
    isHot: true,
    goldPerDay: 1350000,
    usdPerDay: 13.50,
    priceUsd: 30.00,
    powerPerDay: 1350000,
    accentColor: '#06b6d4',
  },
  {
    id: 'infiltrator_20',
    name: 'Shadow Infiltrator',
    roleTitle: 'Stealth kinetic lockpick & high-frequency siphon',
    roiBadge: '⚡ 40%/day',
    isHot: true,
    goldPerDay: 800000,
    usdPerDay: 8.00,
    priceUsd: 20.00,
    powerPerDay: 800000,
    accentColor: '#10b981',
  },
  {
    id: 'boss',
    name: 'Master Vault Boss',
    roleTitle: 'Quantum cipher decryptor & syndicate commander',
    roiBadge: '💎 35%/day',
    isHot: false,
    goldPerDay: 175000,
    usdPerDay: 1.75,
    priceUsd: 5.00,
    powerPerDay: 175000,
    accentColor: '#f59e0b',
  },
  {
    id: 'infiltrator',
    name: 'Cyber Infiltrator',
    roleTitle: 'Zero-day biometric spoofing & duffle runner',
    roiBadge: '30%/day',
    goldPerDay: 75000,
    usdPerDay: 0.75,
    priceUsd: 2.50,
    powerPerDay: 75000,
    accentColor: '#10b981',
  },
  {
    id: 'specialist',
    name: 'Drill Specialist',
    roleTitle: 'Thermal plasma lance & titanium core cutter',
    roiBadge: '25%/day',
    goldPerDay: 25000,
    usdPerDay: 0.25,
    priceUsd: 1.00,
    powerPerDay: 25000,
    accentColor: '#06b6d4',
  },
  {
    id: 'rookie',
    name: 'Lockpick Rookie',
    roleTitle: 'Sub-dermal bypass & pin tumbler specialist',
    roiBadge: '20%/day',
    goldPerDay: 10000,
    usdPerDay: 0.10,
    priceUsd: 0.50,
    powerPerDay: 10000,
    accentColor: '#fbbf24',
  },
];

export const BATTERY_PACKS: BatteryPackItem[] = [
  {
    id: 'pack',
    name: 'Battery Pack',
    kwhAmount: 50000,
    durationLabel: '3d 8h',
    priceUsd: 0.10,
  },
  {
    id: 'plasma',
    name: 'Plasma Cell',
    kwhAmount: 300000,
    durationLabel: '20d 0h',
    priceUsd: 0.50,
  },
  {
    id: 'reactor',
    name: 'Nuclear Micro-Reactor',
    kwhAmount: 2000000,
    durationLabel: '133d 8h',
    priceUsd: 3.00,
    bestValue: true,
  },
];

export const INITIAL_STREAK: DailyMilestone[] = [
  { day: 1, kwh: 2000, label: '2,000', claimed: false, claimable: true },
  { day: 2, kwh: 3000, label: '3,000', claimed: false },
  { day: 3, kwh: 4000, label: '4,000', claimed: false },
  { day: 4, kwh: 5000, label: '5,000', claimed: false },
  { day: 5, kwh: 6000, label: '6,000', claimed: false },
  { day: 6, kwh: 8000, label: '8,000', claimed: false },
  { day: 7, kwh: 12000, label: '12K', claimed: false, bonusTag: '+Drone 🎁' },
];

export const CRYPTO_ASSETS: Record<CryptoSymbol, CryptoAssetConfig> = {
  GRAM: {
    symbol: 'GRAM',
    name: 'GRAM',
    network: 'TON',
    ratePerUsd: 0.892857143,
    minUsd: 5.0,
    depositAddress: 'UQDAqNQO65I06uJT4oxnfQPAQoE3qnMYYSeXtat_fF-JioNR',
    addressPrefix: 'UQ',
  },
  USDT: {
    symbol: 'USDT',
    name: 'USD₮',
    network: 'TON',
    ratePerUsd: 1.0,
    minUsd: 5.0,
    depositAddress: 'UQDAqNQO65I06uJT4oxnfQPAQoE3qnMYYSeXtat_fF-JioNR',
    addressPrefix: 'UQ',
  },
  TRX: {
    symbol: 'TRX',
    name: 'TRX',
    network: 'TRON',
    ratePerUsd: 6.4516129,
    minUsd: 5.0,
    depositAddress: 'TKuKMQpQVbAfdwzbQm6zxGrfTRdC2ZixVe',
    addressPrefix: 'T',
  },
};

export const INITIAL_TRANSACTIONS: WalletTransaction[] = [];

export const INITIAL_AFFILIATES: AffiliateMember[] = [];

// 100,000 Gold = $1.00 USD => 1,000 Gold = $0.01 USD => 281 Gold = $0.00281 USD
export const GOLD_TO_USD_RATE = 0.00001;
export const MIN_SMELT_GOLD = 1000;
