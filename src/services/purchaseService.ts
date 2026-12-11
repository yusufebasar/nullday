import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Purchases, {
  CustomerInfo,
  isPurchasesError,
  LOG_LEVEL,
  PACKAGE_TYPE,
  PURCHASES_ERROR_CODE,
  PurchasesPackage,
} from 'react-native-purchases';

import { getTranslations, LanguageCode } from '../i18n';

export const PRO_ENTITLEMENT_ID = 'nullday_bill_sub_tracker_pro';
export const PRO_CACHE_STORAGE_KEY = '@nullday_pro_cache_v1';

// Public RevenueCat iOS SDK key for Nullday (com.yusufebasar.nullday, App Store ID 6844971440).
const REVENUECAT_IOS_PUBLIC_API_KEY = 'appl_qUfsTsKiDygwSnSsAyodXygKIdJ';

const INVALID_KEY_MARKERS = ['test_', 'your_', 'placeholder', 'example', 'changeme'];

export class PurchaseUserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PurchaseUserFacingError';
  }
}

export const PLAN_IDS = {
  MONTHLY: 'nullday_pro_monthly',
  YEARLY: 'nullday_pro_yearly',
  LIFETIME: 'nullday_pro_lifetime',
} as const;

export type PlanId = (typeof PLAN_IDS)[keyof typeof PLAN_IDS];

export interface ProEntitlementState {
  isPro: boolean;
  activeProductId: string | null;
  expirationDate: string | null;
  willRenew: boolean;
  isDebugOverride: boolean;
}

export interface PurchaseOutcome {
  status: 'success' | 'cancelled' | 'error';
  entitlement: ProEntitlementState;
  errorMessage?: string;
}

export interface RestoreOutcome {
  restored: boolean;
  cancelled?: boolean;
  entitlement: ProEntitlementState;
  errorMessage?: string;
}

interface CachedProRecord {
  isPro: boolean;
  activeProductId: string | null;
  expirationDate: string | null;
  willRenew: boolean;
  isDebugOverride: boolean;
  updatedAt: string;
}

const DEFAULT_ENTITLEMENT: ProEntitlementState = {
  isPro: false,
  activeProductId: null,
  expirationDate: null,
  willRenew: false,
  isDebugOverride: false,
};

let isRevenueCatConfigured = false;

function isValidRevenueCatApiKey(
  rawKey: string | undefined,
  platform: 'ios' | 'android'
): rawKey is string {
  const trimmed = rawKey?.trim();
  if (!trimmed || trimmed.length < 12) {
    return false;
  }

  const lower = trimmed.toLowerCase();
  if (INVALID_KEY_MARKERS.some((marker) => lower.includes(marker))) {
    return false;
  }

  return platform === 'ios'
    ? /^appl_[A-Za-z0-9]+$/.test(trimmed)
    : /^goog_[A-Za-z0-9]+$/.test(trimmed);
}

function getRevenueCatApiKey(): string | null {
  if (Platform.OS === 'ios') {
    const envKey = process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY?.trim();
    if (isValidRevenueCatApiKey(envKey, 'ios')) {
      return envKey;
    }

    if (isValidRevenueCatApiKey(REVENUECAT_IOS_PUBLIC_API_KEY, 'ios')) {
      return REVENUECAT_IOS_PUBLIC_API_KEY;
    }

    return null;
  }

  if (Platform.OS === 'android') {
    const envKey = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY?.trim();
    return isValidRevenueCatApiKey(envKey, 'android') ? envKey : null;
  }

  return null;
}

async function ensureConfigured(): Promise<boolean> {
  if (isRevenueCatConfigured) {
    return true;
  }

  try {
    const alreadyConfigured = await Purchases.isConfigured();
    if (alreadyConfigured) {
      isRevenueCatConfigured = true;
      return true;
    }
  } catch {
    return false;
  }

  return configurePurchases();
}

function extractEntitlementFromCustomerInfo(
  customerInfo: CustomerInfo
): ProEntitlementState {
  const activeEntitlement =
    customerInfo.entitlements.active[PRO_ENTITLEMENT_ID];

  if (!activeEntitlement) {
    return { ...DEFAULT_ENTITLEMENT };
  }

  return {
    isPro: true,
    activeProductId: activeEntitlement.productIdentifier ?? null,
    expirationDate: activeEntitlement.expirationDate ?? null,
    willRenew: Boolean(activeEntitlement.willRenew),
    isDebugOverride: false,
  };
}

async function writeProCache(state: ProEntitlementState): Promise<void> {
  const record: CachedProRecord = {
    isPro: state.isPro,
    activeProductId: state.activeProductId,
    expirationDate: state.expirationDate,
    willRenew: state.willRenew,
    isDebugOverride: __DEV__ ? state.isDebugOverride : false,
    updatedAt: new Date().toISOString(),
  };

  try {
    await AsyncStorage.setItem(PRO_CACHE_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Cache persistence failures should not interrupt purchase or launch flows.
  }
}

/**
 * Reads the last synchronized Pro entitlement from local AsyncStorage cache
 * for instant startup rendering and offline resilience.
 */
export async function getCachedProState(): Promise<ProEntitlementState> {
  try {
    const raw = await AsyncStorage.getItem(PRO_CACHE_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_ENTITLEMENT };
    }

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return { ...DEFAULT_ENTITLEMENT };
    }

    const record = parsed as Record<string, unknown>;
    const isDebugOverride = Boolean(record.isDebugOverride);

    // Never honor a cached debug override in production / release builds.
    if (!__DEV__ && isDebugOverride) {
      return { ...DEFAULT_ENTITLEMENT };
    }

    return {
      isPro: Boolean(record.isPro),
      activeProductId:
        typeof record.activeProductId === 'string'
          ? record.activeProductId
          : null,
      expirationDate:
        typeof record.expirationDate === 'string'
          ? record.expirationDate
          : null,
      willRenew: Boolean(record.willRenew),
      isDebugOverride: __DEV__ ? isDebugOverride : false,
    };
  } catch {
    return { ...DEFAULT_ENTITLEMENT };
  }
}

/**
 * Safely configures the RevenueCat SDK on launch using platform-specific
 * EXPO_PUBLIC_REVENUECAT_* API keys. Safe to call repeatedly.
 */
export async function configurePurchases(): Promise<boolean> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    return false;
  }

  if (isRevenueCatConfigured) {
    return true;
  }

  const apiKey = getRevenueCatApiKey();
  const expectedPlatform = Platform.OS === 'ios' ? 'ios' : 'android';
  if (!apiKey || !isValidRevenueCatApiKey(apiKey, expectedPlatform)) {
    if (__DEV__) {
      console.warn(
        '[Nullday Purchases] Skipping RevenueCat configure: no valid public API key for this platform.'
      );
    }
    return false;
  }

  try {
    await Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.WARN : LOG_LEVEL.ERROR);

    const alreadyConfigured = await Purchases.isConfigured();
    if (!alreadyConfigured) {
      Purchases.configure({ apiKey });
    }

    isRevenueCatConfigured = true;
    return true;
  } catch (error) {
    if (__DEV__) {
      console.warn(
        '[Nullday Purchases] Failed to initialize RevenueCat native module:',
        error
      );
    }
    return false;
  }
}

async function refreshEntitlementAfterTransaction(
  initialCustomerInfo: CustomerInfo
): Promise<ProEntitlementState> {
  const initialState = extractEntitlementFromCustomerInfo(initialCustomerInfo);

  try {
    await Purchases.invalidateCustomerInfoCache();
    const freshCustomerInfo = await Purchases.getCustomerInfo();
    const freshState = extractEntitlementFromCustomerInfo(freshCustomerInfo);

    const resolvedState =
      freshState.isPro || !initialState.isPro ? freshState : initialState;

    await writeProCache(resolvedState);
    return resolvedState;
  } catch {
    await writeProCache(initialState);
    return initialState;
  }
}

/**
 * Refreshes Pro entitlement directly from RevenueCat (`Purchases.getCustomerInfo()`)
 * using the `nullday_bill_sub_tracker_pro` entitlement and synchronizes `@nullday_pro_cache_v1`.
 * Falls back to the offline cache when RevenueCat cannot be reached.
 */
export async function refreshProState(): Promise<ProEntitlementState> {
  const cached = await getCachedProState();
  if (__DEV__ && cached.isDebugOverride) {
    return cached;
  }

  const configured = await ensureConfigured();
  if (!configured) {
    return cached;
  }

  try {
    const customerInfo = await Purchases.getCustomerInfo();
    const freshState = extractEntitlementFromCustomerInfo(customerInfo);
    await writeProCache(freshState);
    return freshState;
  } catch {
    return cached;
  }
}

/**
 * Subscribes to live RevenueCat customer info updates (renewals, cancellations,
 * Family Sharing, Ask-to-Buy) and keeps the local cache synchronized.
 */
export function subscribeToCustomerInfoUpdates(
  onUpdate: (state: ProEntitlementState) => void
): () => void {
  if (!isRevenueCatConfigured) {
    return () => undefined;
  }

  const listener = (customerInfo: CustomerInfo) => {
    const nextState = extractEntitlementFromCustomerInfo(customerInfo);
    void writeProCache(nextState);
    onUpdate(nextState);
  };

  try {
    Purchases.addCustomerInfoUpdateListener(listener);
  } catch {
    return () => undefined;
  }

  return () => {
    try {
      Purchases.removeCustomerInfoUpdateListener(listener);
    } catch {
      // Ignore cleanup errors if the native module is unavailable.
    }
  };
}

export function isYearlyPackage(pkg: PurchasesPackage): boolean {
  return (
    pkg.packageType === PACKAGE_TYPE.ANNUAL ||
    pkg.product.identifier === PLAN_IDS.YEARLY
  );
}

export function isMonthlyPackage(pkg: PurchasesPackage): boolean {
  return (
    pkg.packageType === PACKAGE_TYPE.MONTHLY ||
    pkg.product.identifier === PLAN_IDS.MONTHLY
  );
}

export function isLifetimePackage(pkg: PurchasesPackage): boolean {
  return (
    pkg.packageType === PACKAGE_TYPE.LIFETIME ||
    pkg.product.identifier === PLAN_IDS.LIFETIME
  );
}

function getPackageSortRank(pkg: PurchasesPackage): number {
  if (isYearlyPackage(pkg)) {
    return 0;
  }
  if (isMonthlyPackage(pkg)) {
    return 1;
  }
  if (isLifetimePackage(pkg)) {
    return 2;
  }
  return 3;
}

/**
 * Fetches live store packages from RevenueCat's current offering and orders
 * them with Annual first, Monthly second, and Lifetime third.
 */
export async function fetchOfferingPackages(): Promise<PurchasesPackage[]> {
  const translations = getTranslations();
  const configured = await ensureConfigured();
  if (!configured) {
    throw new PurchaseUserFacingError(translations.purchases.notConfigured);
  }

  try {
    const offerings = await Purchases.getOfferings();
    const available = offerings.current?.availablePackages ?? [];

    return [...available].sort(
      (a, b) => getPackageSortRank(a) - getPackageSortRank(b)
    );
  } catch (error) {
    if (__DEV__) {
      console.warn('[Nullday Purchases] Failed to fetch RevenueCat offerings:', error);
    }

    if (isPurchasesError(error)) {
      if (error.code === PURCHASES_ERROR_CODE.CONFIGURATION_ERROR) {
        // Offerings/products are not yet live or attached in RevenueCat / App Store Connect.
        // Return an empty list so PaywallModal shows the clean localized empty/retry state.
        return [];
      }

      if (
        error.code === PURCHASES_ERROR_CODE.NETWORK_ERROR ||
        error.code === PURCHASES_ERROR_CODE.OFFLINE_CONNECTION_ERROR
      ) {
        throw new PurchaseUserFacingError(translations.purchases.errNetwork);
      }

      if (error.code === PURCHASES_ERROR_CODE.STORE_PROBLEM_ERROR) {
        throw new PurchaseUserFacingError(translations.purchases.errStoreProblem);
      }
    }

    throw new PurchaseUserFacingError(translations.paywall.loadErrorFallback);
  }
}

function isUserCancelledError(error: unknown): boolean {
  if (isPurchasesError(error)) {
    return (
      error.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR ||
      Boolean(error.userCancelled)
    );
  }

  if (typeof error === 'object' && error !== null) {
    const candidate = error as { userCancelled?: unknown; code?: unknown };
    return (
      candidate.userCancelled === true ||
      candidate.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR
    );
  }

  return false;
}

function mapPurchaseErrorMessage(error: unknown): string {
  const p = getTranslations().purchases;
  if (isPurchasesError(error)) {
    switch (error.code) {
      case PURCHASES_ERROR_CODE.NETWORK_ERROR:
      case PURCHASES_ERROR_CODE.OFFLINE_CONNECTION_ERROR:
        return p.errNetwork;
      case PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR:
        return p.errPending;
      case PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR:
        return p.errAlreadyPurchased;
      case PURCHASES_ERROR_CODE.PURCHASE_NOT_ALLOWED_ERROR:
        return p.errNotAllowed;
      case PURCHASES_ERROR_CODE.STORE_PROBLEM_ERROR:
        return p.errStoreProblem;
      default:
        return p.errGeneric;
    }
  }

  return p.errGeneric;
}

/**
 * Initiates an App Store / Google Play purchase via RevenueCat for the chosen
 * package, handles user cancellation cleanly, and syncs the Pro entitlement.
 */
export async function purchasePackage(
  pkg: PurchasesPackage
): Promise<PurchaseOutcome> {
  const configured = await ensureConfigured();
  if (!configured) {
    const cached = await getCachedProState();
    return {
      status: 'error',
      entitlement: cached,
      errorMessage: getTranslations().purchases.storeConnectError,
    };
  }

  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    const entitlement = await refreshEntitlementAfterTransaction(customerInfo);

    if (!entitlement.isPro) {
      return {
        status: 'error',
        entitlement,
        errorMessage: getTranslations().purchases.purchaseNotActive,
      };
    }

    return {
      status: 'success',
      entitlement,
    };
  } catch (error) {
    const cached = await getCachedProState();
    if (isUserCancelledError(error)) {
      return {
        status: 'cancelled',
        entitlement: cached,
      };
    }

    // If StoreKit reports the user already owns this product, refresh CustomerInfo
    // (and restore if needed) so active Pro access unlocks cleanly without a false error.
    if (
      isPurchasesError(error) &&
      error.code === PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR
    ) {
      try {
        await Purchases.invalidateCustomerInfoCache();
        const latestInfo = await Purchases.getCustomerInfo();
        let entitlement = extractEntitlementFromCustomerInfo(latestInfo);

        if (!entitlement.isPro) {
          const restoredInfo = await Purchases.restorePurchases();
          entitlement =
            await refreshEntitlementAfterTransaction(restoredInfo);
        } else {
          await writeProCache(entitlement);
        }

        if (entitlement.isPro) {
          return {
            status: 'success',
            entitlement,
          };
        }
      } catch {
        // Fall through to standard localized error message if recovery fails.
      }
    }

    return {
      status: 'error',
      entitlement: cached,
      errorMessage: mapPurchaseErrorMessage(error),
    };
  }
}

/**
 * Restores previous App Store / Google Play purchases through RevenueCat,
 * refreshes CustomerInfo, and updates the local cache.
 */
export async function restorePurchases(): Promise<RestoreOutcome> {
  const configured = await ensureConfigured();
  if (!configured) {
    const cached = await getCachedProState();
    return {
      restored: false,
      entitlement: cached,
      errorMessage: getTranslations().purchases.restoreConnectError,
    };
  }

  try {
    const restoredInfo = await Purchases.restorePurchases();
    const entitlement = await refreshEntitlementAfterTransaction(restoredInfo);

    return {
      restored: entitlement.isPro,
      entitlement,
    };
  } catch (error) {
    const cached = await getCachedProState();
    if (isUserCancelledError(error)) {
      return {
        restored: false,
        cancelled: true,
        entitlement: cached,
      };
    }

    return {
      restored: false,
      entitlement: cached,
      errorMessage: mapPurchaseErrorMessage(error),
    };
  }
}

/**
 * Convenience helper returning the verified Pro status boolean.
 */
export async function getProStatus(): Promise<boolean> {
  const state = await refreshProState();
  return state.isPro;
}

/**
 * Convenience helper returning the active store product ID if Pro is active.
 */
export async function getActivePlanId(): Promise<string | null> {
  const state = await getCachedProState();
  return state.isPro ? state.activeProductId : null;
}

/**
 * Formats a known App Store / RevenueCat product ID into a localized label.
 */
export function getPlanDisplayName(
  productId: string | null,
  language?: LanguageCode
): string {
  const p = getTranslations(language).purchases;
  switch (productId) {
    case PLAN_IDS.YEARLY:
      return p.planYearly;
    case PLAN_IDS.MONTHLY:
      return p.planMonthly;
    case PLAN_IDS.LIFETIME:
      return p.planLifetime;
    default:
      return p.planDefault;
  }
}

/**
 * Development-only QA override to inspect Pro vs Free UI flows in local builds.
 * Strictly disabled in release/production builds (`!__DEV__`).
 */
export async function setDebugProOverride(
  enabled: boolean
): Promise<ProEntitlementState> {
  if (!__DEV__) {
    return refreshProState();
  }

  if (!enabled) {
    await writeProCache({ ...DEFAULT_ENTITLEMENT });
    return refreshProState();
  }

  const overrideState: ProEntitlementState = {
    isPro: true,
    activeProductId: PLAN_IDS.YEARLY,
    expirationDate: null,
    willRenew: false,
    isDebugOverride: true,
  };

  await writeProCache(overrideState);
  return overrideState;
}
