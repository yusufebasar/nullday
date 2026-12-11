import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { I18nProvider, useI18n } from './src/i18n/I18nContext';
import { HomeScreen } from './src/screens/HomeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { SubscriptionsScreen } from './src/screens/SubscriptionsScreen';
import {
  cancelSubscriptionReminder,
  syncAllReminders,
} from './src/services/notificationService';
import {
  configurePurchases,
  getCachedProState,
  ProEntitlementState,
  refreshProState,
  subscribeToCustomerInfoUpdates,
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
import {
  getCurrencySymbol,
  getDefaultCurrencySymbol,
  loadSavedCurrencyPreference,
  saveCurrencyPreference,
} from './src/utils/currency';

type TabKey = 'home' | 'subscriptions' | 'settings';

const INITIAL_ENTITLEMENT: ProEntitlementState = {
  isPro: false,
  activeProductId: null,
  expirationDate: null,
  willRenew: false,
  isDebugOverride: false,
};

const COLORS = {
  background: '#0A0F14',
  tabBar: '#0E151D',
  accent: '#2EF2C5',
  accentSoft: 'rgba(46, 242, 197, 0.14)',
  border: 'rgba(255, 255, 255, 0.08)',
  textPrimary: '#F3F7FA',
  textMuted: '#64748B',
} as const;

function AppContent() {
  const { t, language, isLanguageLoaded } = useI18n();

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [defaultCurrency, setDefaultCurrency] = useState<string>(() =>
    getDefaultCurrencySymbol()
  );
  const [entitlement, setEntitlement] =
    useState<ProEntitlementState>(INITIAL_ENTITLEMENT);
  const [isHydrating, setIsHydrating] = useState(true);

  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingSubscription, setEditingSubscription] =
    useState<Subscription | null>(null);

  const [isPaywallVisible, setIsPaywallVisible] = useState(false);
  const [paywallLimitReached, setPaywallLimitReached] = useState(false);

  const subscriptionsRef = useRef<Subscription[]>([]);
  subscriptionsRef.current = subscriptions;
  const lastSyncedLanguageRef = useRef<string | null>(null);

  const isPro = entitlement.isPro;

  const { activeCount, guardAction } = useSubscriptionGate(
    subscriptions,
    isPro
  );

  const tabs = useMemo(
    () =>
      [
        { key: 'home', label: t.tabs.overview, icon: '◉' },
        { key: 'subscriptions', label: t.tabs.subscriptions, icon: '☰' },
        { key: 'settings', label: t.tabs.settings, icon: '⚙' },
      ] as const,
    [t]
  );

  // Sync local notification reminder text after initial hydration & language load,
  // and re-sync whenever the user switches language.
  useEffect(() => {
    if (!isLanguageLoaded || isHydrating) {
      return;
    }
    if (lastSyncedLanguageRef.current !== language) {
      lastSyncedLanguageRef.current = language;
      void syncAllReminders(subscriptionsRef.current).catch(() => undefined);
    }
  }, [language, isLanguageLoaded, isHydrating]);

  useEffect(() => {
    let isMounted = true;
    let unsubscribeCustomerInfo: (() => void) | null = null;

    async function bootstrap() {
      try {
        const [resolvedCurrencyCode, loadedSubscriptions, cachedPro] =
          await Promise.all([
            loadSavedCurrencyPreference(),
            loadSubscriptions(),
            getCachedProState(),
          ]);

        if (!isMounted) {
          return;
        }

        setDefaultCurrency(getCurrencySymbol(resolvedCurrencyCode));
        setSubscriptions(loadedSubscriptions);
        setEntitlement(cachedPro);
        setIsHydrating(false);

        const configured = await configurePurchases();
        if (isMounted && configured) {
          unsubscribeCustomerInfo = subscribeToCustomerInfoUpdates(
            (updated) => {
              if (isMounted) {
                setEntitlement(updated);
                if (updated.isPro) {
                  setPaywallLimitReached(false);
                  setIsPaywallVisible(false);
                }
              }
            }
          );

          const verifiedPro = await refreshProState();
          if (isMounted) {
            setEntitlement(verifiedPro);
          }
        }
      } finally {
        if (isMounted) {
          setIsHydrating(false);
        }
      }
    }

    void bootstrap();

    return () => {
      isMounted = false;
      unsubscribeCustomerInfo?.();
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

  const handleEntitlementChange = useCallback(
    (nextEntitlement: ProEntitlementState) => {
      setEntitlement(nextEntitlement);
      if (nextEntitlement.isPro) {
        setPaywallLimitReached(false);
        setIsPaywallVisible(false);
      }
    },
    []
  );

  const handleDefaultCurrencyChange = useCallback((currency: string) => {
    void saveCurrencyPreference(currency).then((savedCode) => {
      setDefaultCurrency(getCurrencySymbol(savedCode));
    });
  }, []);

  if (isHydrating || !isLanguageLoaded) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <StatusBar style="light" />
        <ActivityIndicator size="large" color={COLORS.accent} />
        <Text style={styles.loadingText}>{t.loading.preparingApp}</Text>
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
            defaultCurrency={defaultCurrency}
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
            entitlement={entitlement}
            activeSubscriptionCount={activeCount}
            onOpenPaywall={handleOpenUpgradePaywall}
            onEntitlementChange={handleEntitlementChange}
            onSyncReminders={handleSyncReminders}
            onResetAllData={handleResetAllData}
          />
        ) : null}
      </View>

      {/* Bottom 3-Tab Navigation Bar */}
      <View style={styles.tabBar}>
        {tabs.map((tab) => {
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
        defaultCurrency={defaultCurrency}
        onDefaultCurrencyChange={handleDefaultCurrencyChange}
        onClose={handleCloseFormModal}
        onSave={handleSaveSubscription}
        onDelete={handleDeleteSubscription}
      />

      {/* Global Pro Paywall Modal */}
      <PaywallModal
        visible={isPaywallVisible}
        onClose={() => setIsPaywallVisible(false)}
        onEntitlementChange={handleEntitlementChange}
        limitReached={paywallLimitReached}
        activeCount={activeCount}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AppContent />
    </I18nProvider>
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
