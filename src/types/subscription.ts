import { CategoryKey } from '../i18n/types';

export type BillingCycle = 'weekly' | 'monthly' | 'yearly';

export const DEFAULT_CURRENCY = '$';

export const REMIND_DAYS_OPTIONS = [1, 3, 7] as const;

export interface Subscription {
  id: string;
  name: string;
  category: string;
  amount: number;
  /** Currency symbol (defaults to resolved device/user currency, falling back to '$'). */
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
  categoryKey: CategoryKey;
  accentColor: string;
  defaultBillingCycle: BillingCycle;
}

export const POPULAR_TEMPLATES: readonly SubscriptionTemplate[] = [
  {
    name: 'Netflix',
    category: 'Entertainment',
    categoryKey: 'entertainment',
    accentColor: '#F87171',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Spotify',
    category: 'Music',
    categoryKey: 'music',
    accentColor: '#4ADE80',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'iCloud+',
    category: 'Cloud Storage',
    categoryKey: 'cloud',
    accentColor: '#60A5FA',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'ChatGPT Plus',
    category: 'AI',
    categoryKey: 'ai',
    accentColor: '#34D399',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'YouTube Premium',
    category: 'Entertainment',
    categoryKey: 'entertainment',
    accentColor: '#FB7185',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Amazon Prime',
    category: 'Shopping & Media',
    categoryKey: 'shopping',
    accentColor: '#38BDF8',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Disney+',
    category: 'Entertainment',
    categoryKey: 'entertainment',
    accentColor: '#818CF8',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Apple Music',
    category: 'Music',
    categoryKey: 'music',
    accentColor: '#F472B6',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Google One',
    category: 'Cloud Storage',
    categoryKey: 'cloud',
    accentColor: '#FBBF24',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Adobe Creative Cloud',
    category: 'Productivity',
    categoryKey: 'productivity',
    accentColor: '#C084FC',
    defaultBillingCycle: 'monthly',
  },
  {
    name: 'Microsoft 365',
    category: 'Productivity',
    categoryKey: 'productivity',
    accentColor: '#6366F1',
    defaultBillingCycle: 'yearly',
  },
  {
    name: 'PlayStation Plus',
    category: 'Gaming',
    categoryKey: 'gaming',
    accentColor: '#A78BFA',
    defaultBillingCycle: 'yearly',
  },
];
