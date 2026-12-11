import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useI18n } from '../i18n/I18nContext';
import { advanceToNextCycle } from '../storage/subscriptionStorage';
import { Subscription } from '../types/subscription';
import {
  formatCurrency,
  getDaysUntilBilling,
  getMonthlyEquivalent,
} from '../utils/billing';
import { getDefaultCurrencySymbol } from '../utils/currency';

export interface HomeScreenProps {
  subscriptions: Subscription[];
  isPro?: boolean;
  defaultCurrency?: string;
  onSubscriptionsChange?: (updated: Subscription[]) => void;
  onAdvanceCycle?: (id: string) => Promise<void> | void;
  onSelectSubscription?: (subscription: Subscription) => void;
  onOpenPaywall?: () => void;
}

interface UpcomingSubscriptionItem {
  subscription: Subscription;
  daysUntil: number;
}

const UPCOMING_WINDOW_DAYS = 14;

const COLORS = {
  background: '#0A0F14',
  surface: '#111922',
  surfaceElevated: '#16222E',
  accent: '#2EF2C5',
  accentSoft: 'rgba(46, 242, 197, 0.12)',
  accentBorder: 'rgba(46, 242, 197, 0.35)',
  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.14)',
  danger: '#FB7185',
  dangerSoft: 'rgba(251, 113, 133, 0.14)',
  border: 'rgba(255, 255, 255, 0.08)',
  textPrimary: '#F3F7FA',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  textOnAccent: '#071412',
} as const;

export const HomeScreen: React.FC<HomeScreenProps> = ({
  subscriptions,
  isPro = false,
  defaultCurrency,
  onSubscriptionsChange,
  onAdvanceCycle,
  onSelectSubscription,
  onOpenPaywall,
}) => {
  const { t, intlLocale, isRTL, formatText, formatDate } = useI18n();
  const [advancingId, setAdvancingId] = useState<string | null>(null);

  const rtlText = isRTL ? styles.rtlText : undefined;

  const getRemainingBadge = (
    daysUntil: number
  ): {
    label: string;
    tone: 'today' | 'tomorrow' | 'soon' | 'overdue';
  } => {
    if (daysUntil < 0) {
      return {
        label: formatText(t.home.badgeOverdue, { days: Math.abs(daysUntil) }),
        tone: 'overdue',
      };
    }
    if (daysUntil === 0) {
      return { label: t.home.badgeToday, tone: 'today' };
    }
    if (daysUntil === 1) {
      return { label: t.home.badgeTomorrow, tone: 'tomorrow' };
    }
    return {
      label: formatText(t.home.badgeDaysLeft, { days: daysUntil }),
      tone: 'soon',
    };
  };

  const activeSubscriptions = useMemo(
    () => subscriptions.filter((sub) => sub.isActive),
    [subscriptions]
  );

  const primaryCurrency = useMemo(
    () =>
      activeSubscriptions[0]?.currency ||
      defaultCurrency ||
      getDefaultCurrencySymbol(),
    [activeSubscriptions, defaultCurrency]
  );

  const monthlyTotal = useMemo(
    () =>
      activeSubscriptions.reduce(
        (sum, sub) => sum + getMonthlyEquivalent(sub.amount, sub.billingCycle),
        0
      ),
    [activeSubscriptions]
  );

  const yearlyProjection = useMemo(() => monthlyTotal * 12, [monthlyTotal]);

  const upcomingItems = useMemo<UpcomingSubscriptionItem[]>(() => {
    const items: UpcomingSubscriptionItem[] = [];

    for (const subscription of activeSubscriptions) {
      try {
        const daysUntil = getDaysUntilBilling(subscription.nextBillingDate);
        if (daysUntil <= UPCOMING_WINDOW_DAYS) {
          items.push({ subscription, daysUntil });
        }
      } catch {
        // Ignore malformed date records instead of crashing the dashboard.
      }
    }

    return items.sort((a, b) => a.daysUntil - b.daysUntil);
  }, [activeSubscriptions]);

  const handleAdvanceCycle = async (id: string) => {
    if (advancingId !== null) {
      return;
    }

    setAdvancingId(id);
    try {
      if (onAdvanceCycle) {
        await onAdvanceCycle(id);
      } else {
        const updated = await advanceToNextCycle(id);
        onSubscriptionsChange?.(updated);
      }
    } finally {
      setAdvancingId(null);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Brand Header */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoMark}>
            <View style={styles.logoInnerDot} />
          </View>
          <View>
            <Text style={[styles.brandTitle, rtlText]}>Nullday</Text>
            <Text style={[styles.brandSubtitle, rtlText]}>
              {t.home.brandSubtitle}
            </Text>
          </View>
        </View>

        {isPro ? (
          <View style={styles.proBadge}>
            <Text style={styles.proBadgeText}>{t.common.pro}</Text>
          </View>
        ) : onOpenPaywall ? (
          <Pressable
            onPress={onOpenPaywall}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.upgradeButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.upgradeButtonText}>{t.common.upgradeToPro}</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Monthly & Yearly Projection Summary Card */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryHeaderRow}>
          <Text style={[styles.summaryLabel, rtlText]}>
            {t.home.monthlyTotalLabel}
          </Text>
          <View style={styles.activeCountPill}>
            <Text style={styles.activeCountText}>
              {formatText(t.home.activeCount, {
                count: activeSubscriptions.length,
              })}
            </Text>
          </View>
        </View>

        <Text style={[styles.monthlyAmount, rtlText]}>
          {formatCurrency(monthlyTotal, primaryCurrency, intlLocale)}
        </Text>

        <View style={styles.summaryDivider} />

        <View style={styles.projectionRow}>
          <View style={styles.projectionTextBlock}>
            <Text style={[styles.projectionLabel, rtlText]}>
              {t.home.yearlyProjection}
            </Text>
            <Text style={[styles.projectionHint, rtlText]}>
              {t.home.yearlyProjectionHint}
            </Text>
          </View>
          <Text style={styles.projectionAmount}>
            {formatCurrency(yearlyProjection, primaryCurrency, intlLocale)}
          </Text>
        </View>
      </View>

      {/* Upcoming 14-Day Payments Section */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, rtlText]}>
          {t.home.upcomingTitle}
        </Text>
        <Text style={styles.sectionMeta}>{t.home.upcomingWindow}</Text>
      </View>

      {upcomingItems.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconCircle}>
            <Text style={styles.emptyIconText}>✓</Text>
          </View>
          <Text style={styles.emptyTitle}>{t.home.emptyTitle}</Text>
          <Text style={styles.emptySubtitle}>{t.home.emptySubtitle}</Text>
        </View>
      ) : (
        <View style={styles.listContainer}>
          {upcomingItems.map(({ subscription, daysUntil }) => {
            const badge = getRemainingBadge(daysUntil);
            const isAdvancing = advancingId === subscription.id;

            return (
              <Pressable
                key={subscription.id}
                onPress={() => onSelectSubscription?.(subscription)}
                style={({ pressed }) => [
                  styles.upcomingCard,
                  pressed && onSelectSubscription && styles.pressed,
                ]}
              >
                <View
                  style={[
                    styles.accentBar,
                    { backgroundColor: subscription.accentColor },
                  ]}
                />

                <View style={styles.cardBody}>
                  <View style={styles.cardTopRow}>
                    <View style={styles.titleBlock}>
                      <Text style={[styles.subName, rtlText]} numberOfLines={1}>
                        {subscription.name}
                      </Text>
                      <Text style={[styles.subMeta, rtlText]} numberOfLines={1}>
                        {subscription.category || t.common.general} ·{' '}
                        {t.cycles[subscription.billingCycle]}
                      </Text>
                    </View>

                    <View style={styles.amountBlock}>
                      <Text style={styles.subAmount}>
                        {formatCurrency(
                          subscription.amount,
                          subscription.currency,
                          intlLocale
                        )}
                      </Text>
                      <View
                        style={[
                          styles.daysBadge,
                          badge.tone === 'today' && styles.badgeToday,
                          badge.tone === 'tomorrow' && styles.badgeTomorrow,
                          badge.tone === 'overdue' && styles.badgeOverdue,
                        ]}
                      >
                        <Text
                          style={[
                            styles.daysBadgeText,
                            badge.tone === 'today' && styles.badgeTextToday,
                            badge.tone === 'tomorrow' &&
                              styles.badgeTextTomorrow,
                            badge.tone === 'overdue' && styles.badgeTextOverdue,
                          ]}
                        >
                          {badge.label}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.cardActionRow}>
                    <Text
                      style={[styles.dateText, rtlText]}
                      numberOfLines={1}
                    >
                      {formatText(t.home.renewalLabel, {
                        date: formatDate(subscription.nextBillingDate),
                      })}
                    </Text>

                    <Pressable
                      onPress={() => handleAdvanceCycle(subscription.id)}
                      disabled={advancingId !== null}
                      accessibilityRole="button"
                      accessibilityLabel={formatText(
                        t.home.markPaidAccessibility,
                        { name: subscription.name }
                      )}
                      style={({ pressed }) => [
                        styles.paidButton,
                        advancingId !== null && styles.buttonDisabled,
                        pressed && advancingId === null && styles.pressed,
                      ]}
                    >
                      {isAdvancing ? (
                        <ActivityIndicator size="small" color={COLORS.accent} />
                      ) : (
                        <Text style={styles.paidButtonText} numberOfLines={1}>
                          {t.home.markPaidButton}
                        </Text>
                      )}
                    </Pressable>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoMark: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1.5,
    borderColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoInnerDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.accent,
  },
  brandTitle: {
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 1,
  },
  proBadge: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  proBadgeText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  upgradeButton: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  upgradeButtonText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    marginBottom: 26,
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  activeCountPill: {
    backgroundColor: COLORS.accentSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  activeCountText: {
    color: COLORS.accent,
    fontSize: 11.5,
    fontWeight: '700',
  },
  monthlyAmount: {
    color: COLORS.textPrimary,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 16,
  },
  projectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  projectionTextBlock: {
    flex: 1,
  },
  projectionLabel: {
    color: COLORS.textPrimary,
    fontSize: 13.5,
    fontWeight: '700',
  },
  projectionHint: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    marginTop: 2,
  },
  projectionAmount: {
    color: COLORS.accent,
    fontSize: 18,
    fontWeight: '800',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  sectionMeta: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyIconText: {
    color: COLORS.accent,
    fontSize: 18,
    fontWeight: '800',
  },
  emptyTitle: {
    color: COLORS.textPrimary,
    fontSize: 15.5,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 6,
  },
  emptySubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  listContainer: {
    gap: 12,
  },
  upcomingCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  accentBar: {
    width: 5,
  },
  cardBody: {
    flex: 1,
    padding: 14,
    gap: 12,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleBlock: {
    flex: 1,
  },
  subName: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  subMeta: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    marginTop: 2,
  },
  amountBlock: {
    alignItems: 'flex-end',
    gap: 6,
  },
  subAmount: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  daysBadge: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  badgeToday: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  badgeTomorrow: {
    backgroundColor: COLORS.warningSoft,
  },
  badgeOverdue: {
    backgroundColor: COLORS.dangerSoft,
  },
  daysBadgeText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  badgeTextToday: {
    color: COLORS.accent,
  },
  badgeTextTomorrow: {
    color: COLORS.warning,
  },
  badgeTextOverdue: {
    color: COLORS.danger,
  },
  cardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  dateText: {
    color: COLORS.textMuted,
    fontSize: 12,
    flex: 1,
  },
  paidButton: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  paidButtonText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.8,
  },
  rtlText: {
    writingDirection: 'rtl',
    textAlign: 'right',
  },
});

export default HomeScreen;
