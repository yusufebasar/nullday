import { useCallback, useMemo } from 'react';

import {
  canAddSubscription,
  FREE_SUBSCRIPTION_LIMIT,
} from '../storage/subscriptionStorage';
import { Subscription } from '../types/subscription';

export interface SubscriptionGateResult {
  activeCount: number;
  remainingFreeSlots: number;
  hasReachedLimit: boolean;
  guardAction: <T = void>(
    callback: () => T,
    onLimitReached: () => void
  ) => T | undefined;
}

/**
 * Enforces the free 5-subscription limit for non-Pro users and provides
 * reactive slot counters plus a `guardAction` wrapper for gated creation flows.
 */
export function useSubscriptionGate(
  subscriptions: Subscription[],
  isPro: boolean
): SubscriptionGateResult {
  const activeCount = useMemo(
    () => subscriptions.filter((sub) => sub.isActive).length,
    [subscriptions]
  );

  const remainingFreeSlots = useMemo(() => {
    if (isPro) {
      return Number.POSITIVE_INFINITY;
    }

    return Math.max(0, FREE_SUBSCRIPTION_LIMIT - activeCount);
  }, [activeCount, isPro]);

  const hasReachedLimit = useMemo(
    () => !canAddSubscription(activeCount, isPro),
    [activeCount, isPro]
  );

  const guardAction = useCallback(
    <T = void>(
      callback: () => T,
      onLimitReached: () => void
    ): T | undefined => {
      if (canAddSubscription(activeCount, isPro)) {
        return callback();
      }

      onLimitReached();
      return undefined;
    },
    [activeCount, isPro]
  );

  return {
    activeCount,
    remainingFreeSlots,
    hasReachedLimit,
    guardAction,
  };
}
