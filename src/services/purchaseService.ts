import AsyncStorage from '@react-native-async-storage/async-storage';

export const PLAN_IDS = {
  MONTHLY: 'renewo_pro_monthly',
  YEARLY: 'renewo_pro_yearly',
  LIFETIME: 'renewo_pro_lifetime',
} as const;

export type PlanId = (typeof PLAN_IDS)[keyof typeof PLAN_IDS];

export const PRO_STORAGE_KEY = '@renewo_pro_status_v1';

export interface PlanOffering {
  id: PlanId;
  title: string;
  description: string;
  price: string;
  periodLabel: string;
  badge?: string;
  savingsBadge?: string;
  isRecommended?: boolean;
}

export interface PurchaseResult {
  success: boolean;
  isPro: boolean;
  planId: PlanId;
}

export interface RestoreResult {
  restored: boolean;
  isPro: boolean;
}

interface StoredProState {
  isPro: boolean;
  activePlanId: string | null;
  updatedAt: string;
  isDebugOverride?: boolean;
}

const VALID_PLAN_IDS: ReadonlySet<string> = new Set<string>(
  Object.values(PLAN_IDS)
);

function isValidPlanId(planId: string): planId is PlanId {
  return VALID_PLAN_IDS.has(planId);
}

async function readProState(): Promise<StoredProState> {
  try {
    const raw = await AsyncStorage.getItem(PRO_STORAGE_KEY);
    if (!raw) {
      return { isPro: false, activePlanId: null, updatedAt: '' };
    }

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return { isPro: false, activePlanId: null, updatedAt: '' };
    }

    const record = parsed as Record<string, unknown>;
    return {
      isPro: Boolean(record.isPro),
      activePlanId:
        typeof record.activePlanId === 'string' ? record.activePlanId : null,
      updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : '',
      isDebugOverride: Boolean(record.isDebugOverride),
    };
  } catch {
    return { isPro: false, activePlanId: null, updatedAt: '' };
  }
}

async function writeProState(state: StoredProState): Promise<void> {
  await AsyncStorage.setItem(PRO_STORAGE_KEY, JSON.stringify(state));
}

/**
 * Returns the available Nullday Pro offerings with placeholder localized prices.
 *
 * TODO(StoreKit 2 / Native IAP): Replace placeholder metadata with live product
 * objects fetched via StoreKit 2 `Product.products(for:)` / Play Billing.
 */
export function getOfferings(): PlanOffering[] {
  return [
    {
      id: PLAN_IDS.YEARLY,
      title: 'Yıllık Pro',
      description: 'Aylık ~$1.25 eşdeğeri — en avantajlı seçenek, %50 tasarruf',
      price: '$14.99',
      periodLabel: '/ yıl',
      badge: 'En Popüler',
      savingsBadge: '%50 Tasarruf',
      isRecommended: true,
    },
    {
      id: PLAN_IDS.MONTHLY,
      title: 'Aylık Pro',
      description: 'Esnek aylık abonelik ($2.49 / ay), istediğin zaman iptal et',
      price: '$2.49',
      periodLabel: '/ ay',
    },
    {
      id: PLAN_IDS.LIFETIME,
      title: 'Ömür Boyu Pro',
      description:
        'Tek seferlik $29.99 ödeme ile tüm Pro özelliklere ömür boyu erişim',
      price: '$29.99',
      periodLabel: '(Tek Seferlik)',
      badge: 'Tek Seferlik',
    },
  ];
}

/**
 * Persists Pro entitlement and active plan ID locally in AsyncStorage.
 *
 * TODO(StoreKit 2 / Native IAP):
 * 1. Trigger native purchase sheet (`Product.purchase()` on iOS StoreKit 2
 *    or `launchBillingFlow` on Android).
 * 2. Verify the signed JWS transaction / purchase receipt locally on-device.
 * 3. Finish the transaction (`transaction.finish()`) before unlocking Pro.
 */
export async function purchasePlan(planId: string): Promise<PurchaseResult> {
  if (!isValidPlanId(planId)) {
    throw new Error(`Unsupported planId: "${planId}"`);
  }

  // TODO(StoreKit 2 / Native IAP): Execute native purchase request here and
  // verify entitlement before writing local cache.
  const nextState: StoredProState = {
    isPro: true,
    activePlanId: planId,
    updatedAt: new Date().toISOString(),
    isDebugOverride: false,
  };

  await writeProState(nextState);

  return {
    success: true,
    isPro: true,
    planId,
  };
}

/**
 * Restores previously purchased Pro status.
 *
 * TODO(StoreKit 2 / Native IAP):
 * 1. Call `AppStore.sync()` and iterate `Transaction.currentEntitlements`.
 * 2. Update local AsyncStorage cache when an active entitlement is found.
 */
export async function restorePurchases(): Promise<RestoreResult> {
  // TODO(StoreKit 2 / Native IAP): Sync entitlements with Apple App Store /
  // Google Play Billing and reconcile with local storage.
  const state = await readProState();

  return {
    restored: state.isPro,
    isPro: state.isPro,
  };
}

/**
 * Reads the persisted Pro status as a boolean.
 */
export async function getProStatus(): Promise<boolean> {
  const state = await readProState();
  return state.isPro;
}

/**
 * Reads the persisted active Pro plan identifier if Pro is active.
 */
export async function getActivePlanId(): Promise<PlanId | null> {
  const state = await readProState();
  if (!state.isPro || !state.activePlanId || !isValidPlanId(state.activePlanId)) {
    return null;
  }
  return state.activePlanId;
}

/**
 * Developer/QA helper to toggle Pro entitlement with a single call.
 */
export async function setDebugProOverride(enabled: boolean): Promise<boolean> {
  const nextState: StoredProState = {
    isPro: enabled,
    activePlanId: enabled ? PLAN_IDS.YEARLY : null,
    updatedAt: new Date().toISOString(),
    isDebugOverride: true,
  };

  await writeProState(nextState);
  return enabled;
}
