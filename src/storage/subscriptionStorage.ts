import AsyncStorage from '@react-native-async-storage/async-storage';

import { BillingCycle, Subscription } from '../types/subscription';
import { getNextBillingDate } from '../utils/billing';
import { getDefaultCurrencySymbol } from '../utils/currency';

export const STORAGE_KEY = '@renewo_subscriptions_v1';
export const FREE_SUBSCRIPTION_LIMIT = 5;

const VALID_BILLING_CYCLES: ReadonlySet<BillingCycle> = new Set<BillingCycle>([
  'weekly',
  'monthly',
  'yearly',
]);

let operationQueue: Promise<unknown> = Promise.resolve();

/**
 * Serializes AsyncStorage operations in a strict FIFO promise chain to prevent
 * read-modify-write race conditions across concurrent mutations.
 */
function enqueueOperation<T>(operation: () => Promise<T>): Promise<T> {
  const next = operationQueue.then(operation, operation);
  operationQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function toSafeNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return fallback;
    }

    const direct = Number(trimmed);
    if (Number.isFinite(direct)) {
      return direct;
    }

    if (trimmed.includes(',') && !trimmed.includes('.')) {
      const normalized = Number(trimmed.replace(',', '.'));
      if (Number.isFinite(normalized)) {
        return normalized;
      }
    }
  }

  return fallback;
}

function isValidBillingCycle(value: unknown): value is BillingCycle {
  return (
    typeof value === 'string' &&
    VALID_BILLING_CYCLES.has(value as BillingCycle)
  );
}

function normalizeSubscription(raw: unknown): Subscription | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }

  const record = raw as Record<string, unknown>;

  if (
    typeof record.id !== 'string' ||
    record.id.trim().length === 0 ||
    typeof record.name !== 'string' ||
    typeof record.nextBillingDate !== 'string'
  ) {
    return null;
  }

  const isActive =
    typeof record.isActive === 'boolean'
      ? record.isActive
      : record.isActive === 'false'
        ? false
        : Boolean(record.isActive);

  return {
    id: record.id,
    name: record.name,
    category: typeof record.category === 'string' ? record.category : '',
    amount: toSafeNumber(record.amount, 0),
    currency:
      typeof record.currency === 'string' && record.currency.trim().length > 0
        ? record.currency
        : getDefaultCurrencySymbol(),
    billingCycle: isValidBillingCycle(record.billingCycle)
      ? record.billingCycle
      : 'monthly',
    nextBillingDate: record.nextBillingDate,
    remindDaysBefore: toSafeNumber(record.remindDaysBefore, 1),
    isActive,
    accentColor:
      typeof record.accentColor === 'string' &&
      record.accentColor.trim().length > 0
        ? record.accentColor
        : '#60A5FA',
  };
}

function sanitizeSubscriptionItem(item: Subscription): Subscription {
  return {
    ...item,
    amount: toSafeNumber(item.amount, 0),
    remindDaysBefore: toSafeNumber(item.remindDaysBefore, 1),
    currency:
      typeof item.currency === 'string' && item.currency.trim().length > 0
        ? item.currency
        : getDefaultCurrencySymbol(),
    billingCycle: isValidBillingCycle(item.billingCycle)
      ? item.billingCycle
      : 'monthly',
    isActive: Boolean(item.isActive),
  };
}

async function readSubscriptionsUnqueued(): Promise<Subscription[]> {
  try {
    const rawJson = await AsyncStorage.getItem(STORAGE_KEY);
    if (!rawJson) {
      return [];
    }

    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const validItems: Subscription[] = [];
    for (const entry of parsed) {
      const normalized = normalizeSubscription(entry);
      if (normalized !== null) {
        validItems.push(normalized);
      }
    }

    return validItems;
  } catch {
    return [];
  }
}

async function writeSubscriptionsUnqueued(items: Subscription[]): Promise<void> {
  const sanitized = items.map(sanitizeSubscriptionItem);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
}

/**
 * Loads all stored subscriptions safely.
 * Returns an empty array if storage is empty or contains malformed JSON.
 * Ensures numeric fields (`amount`, `remindDaysBefore`) are always numbers.
 */
export function loadSubscriptions(): Promise<Subscription[]> {
  return enqueueOperation(() => readSubscriptionsUnqueued());
}

/**
 * Persists the full subscription list to AsyncStorage.
 */
export function saveSubscriptions(items: Subscription[]): Promise<void> {
  return enqueueOperation(() => writeSubscriptionsUnqueued(items));
}

/**
 * Updates an existing subscription by `id`, or prepends it if it does not exist.
 */
export function upsertSubscription(item: Subscription): Promise<Subscription[]> {
  return enqueueOperation(async () => {
    const current = await readSubscriptionsUnqueued();
    const sanitizedItem = sanitizeSubscriptionItem(item);
    const existingIndex = current.findIndex(
      (sub) => sub.id === sanitizedItem.id
    );

    const updated =
      existingIndex >= 0
        ? current.map((sub, index) =>
            index === existingIndex ? sanitizedItem : sub
          )
        : [sanitizedItem, ...current];

    await writeSubscriptionsUnqueued(updated);
    return updated;
  });
}

/**
 * Removes a subscription by `id` and persists the remaining list.
 */
export function deleteSubscription(id: string): Promise<Subscription[]> {
  return enqueueOperation(async () => {
    const current = await readSubscriptionsUnqueued();
    const updated = current.filter((sub) => sub.id !== id);
    await writeSubscriptionsUnqueued(updated);
    return updated;
  });
}

/**
 * Toggles the `isActive` flag of the subscription matching `id`.
 */
export function toggleSubscriptionActive(id: string): Promise<Subscription[]> {
  return enqueueOperation(async () => {
    const current = await readSubscriptionsUnqueued();
    const updated = current.map((sub) =>
      sub.id === id ? { ...sub, isActive: !sub.isActive } : sub
    );
    await writeSubscriptionsUnqueued(updated);
    return updated;
  });
}

/**
 * Advances the subscription's `nextBillingDate` to the next valid cycle date
 * using `getNextBillingDate`.
 */
export function advanceToNextCycle(id: string): Promise<Subscription[]> {
  return enqueueOperation(async () => {
    const current = await readSubscriptionsUnqueued();
    const updated = current.map((sub) =>
      sub.id === id
        ? {
            ...sub,
            nextBillingDate: getNextBillingDate(
              sub.nextBillingDate,
              sub.billingCycle
            ),
          }
        : sub
    );
    await writeSubscriptionsUnqueued(updated);
    return updated;
  });
}

/**
 * Clears all stored subscriptions from AsyncStorage.
 */
export function clearAllSubscriptions(): Promise<void> {
  return enqueueOperation(async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
  });
}

/**
 * Checks whether a new active subscription can be added under the free tier limit.
 */
export function canAddSubscription(
  activeCount: number,
  isPro: boolean
): boolean {
  if (isPro) {
    return true;
  }

  return activeCount < FREE_SUBSCRIPTION_LIMIT;
}
