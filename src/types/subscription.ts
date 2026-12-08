export type BillingCycle = 'weekly' | 'monthly' | 'yearly';

export const DEFAULT_CURRENCY = '₺';

export const REMIND_DAYS_OPTIONS = [1, 3, 7] as const;

export interface Subscription {
  id: string;
  name: string;
  category: string;
  amount: number;
  /** Currency symbol (defaults to '₺'). */
  currency: string;
  billingCycle: BillingCycle;
  /** ISO 8601 date string (YYYY-MM-DD or full ISO timestamp). */
  nextBillingDate: string;
  /** Number of days before renewal to send a reminder (1, 3, or 7). */
  remindDaysBefore: number;
  isActive: boolean;
  /** Pastel or modern HEX accent color (e.g. '#E57373'). */
  accentColor: string;
}

export interface SubscriptionTemplate {
  name: string;
  category: string;
  accentColor: string;
  defaultBillingCycle: BillingCycle;
}

export const POPULAR_TEMPLATES: readonly SubscriptionTemplate[] = [
  {
    name: 'Netflix',
    category: 'Eğlence',
    accentColor: '#F87171',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Spotify',
    category: 'Müzik',
    accentColor: '#4ADE80',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'iCloud+',
    category: 'Bulut Depolama',
    accentColor: '#60A5FA',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'ChatGPT Plus',
    category: 'Yapay Zeka',
    accentColor: '#34D399',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'YouTube Premium',
    category: 'Eğlence',
    accentColor: '#FB7185',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Amazon Prime',
    category: 'Alışveriş & Eğlence',
    accentColor: '#38BDF8',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Disney+',
    category: 'Eğlence',
    accentColor: '#818CF8',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Apple Music',
    category: 'Müzik',
    accentColor: '#F472B6',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Google One',
    category: 'Bulut Depolama',
    accentColor: '#FBBF24',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Adobe Creative Cloud',
    category: 'Üretkenlik',
    accentColor: '#C084FC',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Microsoft 365',
    category: 'Üretkenlik',
    accentColor: '#6366F1',
    defaultBillingCycle: 'yearly',
  },
  {
    name: 'PlayStation Plus',
    category: 'Oyun',
    accentColor: '#A78BFA',
    defaultBillingCycle: 'yearly',
  },
];
