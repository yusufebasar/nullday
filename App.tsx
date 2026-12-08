import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { PaywallModal } from './src/components/PaywallModal';
import { SubscriptionFormModal } from './src/components/SubscriptionFormModal';
import { useSubscriptionGate } from './src/hooks/useSubscriptionGate';
import { HomeScreen } from './src/screens/HomeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { SubscriptionsScreen } from './src/screens/SubscriptionsScreen';
import {
  cancelSubscriptionReminder,
  syncAllReminders,
} from './src/services/notificationService';
import {
  getActivePlanId,
  getProStatus,
  PlanId,
} from './src/services/purchaseService';
import {
  advanceToNextCycle,
  clearAllSubscriptions,
  deleteSubscription,
  FREE_SUBSCRIPTION_LIMIT,
  loadSubscriptions,
  upsertSubscription,
} from './src/storage/subscriptionStorage';
import { Subscription } from './src/types/subscription';

type TabKey = 'home' | 'subscriptions' | 'settings';

const TABS: readonly { key: TabKey; label: string; icon: string }[] = [
  { key: 'home', label: 'Özet', icon: '◉' },
  { key: 'subscriptions', label: 'Abonelikler', icon: '☰' },
  { key: 'settings', label: 'Ayarlar', icon: '⚙' },
];

const COLORS = {
  background: '#0A0F14',
  tabBar: '#0E151D',
  accent: '#2EF2C5',
  accentSoft: 'rgba(46, 242, 197, 0.14)',
  border: 'rgba(255, 255, 255, 0.08)',
  textPrimary: '#F3F7FA',
  textMuted: '#64748B',
} as const;

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [isPro, setIsPro] = useState(false);
  const [activePlanId, setActivePlanId] = useState<PlanId | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);

  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingSubscription, setEditingSubscription] =
    useState<Subscription | null>(null);

  const [isPaywallVisible, setIsPaywallVisible] = useState(false);
  const [paywallLimitReached, setPaywallLimitReached] = useState(false);

  const { activeCount, guardAction } = useSubscriptionGate(
    subscriptions,
    isPro
  );

  useEffect(() => {
    let isMounted = true;

    async function bootstrap() {
      try {
        const [loadedSubscriptions, proStatus, planId] = await Promise.all([
          loadSubscriptions(),
          getProStatus(),
          getActivePlanId(),
        ]);

        if (!isMounted) {
          return;
        }

        setSubscriptions(loadedSubscriptions);
        setIsPro(proStatus);
        setActivePlanId(planId);

        await syncAllReminders(loadedSubscriptions).catch(() => undefined);
      } finally {
        if (isMounted) {
          setIsHydrating(false);
        }
      }
    }

    void bootstrap();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleOpenUpgradePaywall = useCallback(() => {
    setPaywallLimitReached(false);
    setIsPaywallVisible(true);
  }, []);

  const handleOpenLimitPaywall = useCallback(() => {
    setPaywallLimitReached(true);
    setIsPaywallVisible(true);
  }, []);

  const handleOpenAddModal = useCallback(() => {
    guardAction(() => {
      setEditingSubscription(null);
      setIsFormVisible(true);
    }, handleOpenLimitPaywall);
  }, [guardAction, handleOpenLimitPaywall]);

  const handleOpenEditModal = useCallback((subscription: Subscription) => {
    setEditingSubscription(subscription);
    setIsFormVisible(true);
  }, []);

  const handleCloseFormModal = useCallback(() => {
    setIsFormVisible(false);
    setEditingSubscription(null);
  }, []);

  const handleSaveSubscription = useCallback(
    async (subscription: Subscription) => {
      const isReactivatingPaused =
        editingSubscription !== null &&
        !editingSubscription.isActive &&
        subscription.isActive;

      if (
        isReactivatingPaused &&
        !isPro &&
        activeCount >= FREE_SUBSCRIPTION_LIMIT
      ) {
        setIsFormVisible(false);
        setEditingSubscription(null);
        handleOpenLimitPaywall();
        return;
      }

      const updated = await upsertSubscription(subscription);
      setSubscriptions(updated);
      setIsFormVisible(false);
      setEditingSubscription(null);
      await syncAllReminders(updated).catch(() => undefined);
    },
    [editingSubscription, isPro, activeCount, handleOpenLimitPaywall]
  );

  const handleDeleteSubscription = useCallback(async (id: string) => {
    const updated = await deleteSubscription(id);
    setSubscriptions(updated);
    setIsFormVisible(false);
    setEditingSubscription(null);
    await cancelSubscriptionReminder(id).catch(() => undefined);
  }, []);

  const handleAdvanceCycle = useCallback(async (id: string) => {
    const updated = await advanceToNextCycle(id);
    setSubscriptions(updated);
    await syncAllReminders(updated).catch(() => undefined);
  }, []);

  const handleSyncReminders = useCallback(async () => {
    await syncAllReminders(subscriptions).catch(() => undefined);
  }, [subscriptions]);

  const handleResetAllData = useCallback(async () => {
    await clearAllSubscriptions();
    setSubscriptions([]);
    await syncAllReminders([]).catch(() => undefined);
  }, []);

  const handlePurchaseSuccess = useCallback((planId: string) => {
    setIsPro(true);
    setActivePlanId(planId as PlanId);
    setIsPaywallVisible(false);
    setPaywallLimitReached(false);
  }, []);

  const handleRestoreSuccess = useCallback(async () => {
    const [proStatus, planId] = await Promise.all([
      getProStatus(),
      getActivePlanId(),
    ]);
    setIsPro(proStatus);
    setActivePlanId(planId);
    if (proStatus) {
      setIsPaywallVisible(false);
      setPaywallLimitReached(false);
    }
  }, []);

  const handleProStatusChange = useCallback(
    (nextIsPro: boolean, nextPlanId: PlanId | null) => {
      setIsPro(nextIsPro);
      setActivePlanId(nextPlanId);
    },
    []
  );

  if (isHydrating) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <StatusBar style="light" />
        <ActivityIndicator size="large" color={COLORS.accent} />
        <Text style={styles.loadingText}>Nullday hazırlanıyor...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />

      <View style={styles.contentContainer}>
        {activeTab === 'home' ? (
          <HomeScreen
            subscriptions={subscriptions}
            isPro={isPro}
            onAdvanceCycle={handleAdvanceCycle}
            onSelectSubscription={handleOpenEditModal}
            onOpenPaywall={handleOpenUpgradePaywall}
          />
        ) : null}

        {activeTab === 'subscriptions' ? (
          <SubscriptionsScreen
            subscriptions={subscriptions}
            isPro={isPro}
            onAddPress={handleOpenAddModal}
            onEditSubscription={handleOpenEditModal}
            onOpenPaywall={handleOpenLimitPaywall}
          />
        ) : null}

        {activeTab === 'settings' ? (
          <SettingsScreen
            isPro={isPro}
            activePlanId={activePlanId}
            activeSubscriptionCount={activeCount}
            onOpenPaywall={handleOpenUpgradePaywall}
            onProStatusChange={handleProStatusChange}
            onSyncReminders={handleSyncReminders}
            onResetAllData={handleResetAllData}
          />
        ) : null}
      </View>

      {/* Bottom 3-Tab Navigation Bar */}
      <View style={styles.tabBar}>
        {TABS.map((tab) => {
          const isSelected = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              style={({ pressed }) => [
                styles.tabItem,
                pressed && styles.tabPressed,
              ]}
            >
              <View
                style={[
                  styles.tabIconPill,
                  isSelected && styles.tabIconPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.tabIcon,
                    isSelected && styles.tabIconActive,
                  ]}
                >
                  {tab.icon}
                </Text>
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  isSelected && styles.tabLabelActive,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Global Add / Edit Subscription Modal */}
      <SubscriptionFormModal
        visible={isFormVisible}
        initialSubscription={editingSubscription}
        onClose={handleCloseFormModal}
        onSave={handleSaveSubscription}
        onDelete={handleDeleteSubscription}
      />

      {/* Global Pro Paywall Modal */}
      <PaywallModal
        visible={isPaywallVisible}
        onClose={() => setIsPaywallVisible(false)}
        onPurchaseSuccess={handlePurchaseSuccess}
        onRestoreSuccess={() => {
          void handleRestoreSuccess();
        }}
        limitReached={paywallLimitReached}
        activeCount={activeCount}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 0 : 0,
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  contentContainer: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.tabBar,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 6 : 12,
    paddingHorizontal: 12,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabPressed: {
    opacity: 0.78,
  },
  tabIconPill: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tabIconPillActive: {
    backgroundColor: COLORS.accentSoft,
  },
  tabIcon: {
    color: COLORS.textMuted,
    fontSize: 16,
    fontWeight: '700',
  },
  tabIconActive: {
    color: COLORS.accent,
  },
  tabLabel: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: COLORS.accent,
    fontWeight: '700',
  },
});
