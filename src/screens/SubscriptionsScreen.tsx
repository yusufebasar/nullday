import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useSubscriptionGate } from '../hooks/useSubscriptionGate';
import { useI18n } from '../i18n/I18nContext';
import { FREE_SUBSCRIPTION_LIMIT } from '../storage/subscriptionStorage';
import { Subscription } from '../types/subscription';
import { formatCurrency, getDaysUntilBilling } from '../utils/billing';

export interface SubscriptionsScreenProps {
  subscriptions: Subscription[];
  isPro: boolean;
  onAddPress: () => void;
  onEditSubscription: (subscription: Subscription) => void;
  onOpenPaywall?: () => void;
}

const ALL_CATEGORY_KEY = '__ALL__';

const COLORS = {
  background: '#0A0F14',
  surface: '#111922',
  surfaceElevated: '#16222E',
  accent: '#2EF2C5',
  accentSoft: 'rgba(46, 242, 197, 0.12)',
  accentBorder: 'rgba(46, 242, 197, 0.35)',
  danger: '#FB7185',
  dangerSoft: 'rgba(251, 113, 133, 0.14)',
  border: 'rgba(255, 255, 255, 0.08)',
  textPrimary: '#F3F7FA',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  textOnAccent: '#071412',
} as const;

export const SubscriptionsScreen: React.FC<SubscriptionsScreenProps> = ({
  subscriptions,
  isPro,
  onAddPress,
  onEditSubscription,
  onOpenPaywall,
}) => {
  const { t, intlLocale, isRTL, formatText, formatDate } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] =
    useState<string>(ALL_CATEGORY_KEY);

  const rtlText = isRTL ? styles.rtlText : undefined;

  const { activeCount, hasReachedLimit, guardAction } = useSubscriptionGate(
    subscriptions,
    isPro
  );

  const getRelativeDayHint = (dateIso: string): string | null => {
    try {
      const days = getDaysUntilBilling(dateIso);
      if (days < 0) {
        return formatText(t.home.badgeOverdue, { days: Math.abs(days) });
      }
      if (days === 0) {
        return t.home.badgeToday;
      }
      if (days === 1) {
        return t.home.badgeTomorrow;
      }
      return formatText(t.subscriptions.daysFromNow, { days });
    } catch {
      return null;
    }
  };

  const categories = useMemo<string[]>(() => {
    const unique = new Set<string>();
    for (const sub of subscriptions) {
      const cat = sub.category.trim();
      if (cat.length > 0) {
        unique.add(cat);
      }
    }
    return [ALL_CATEGORY_KEY, ...Array.from(unique)];
  }, [subscriptions]);

  const activeCategory = categories.includes(selectedCategory)
    ? selectedCategory
    : ALL_CATEGORY_KEY;

  const filteredSubscriptions = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase(intlLocale);

    return subscriptions.filter((sub) => {
      const matchesCategory =
        activeCategory === ALL_CATEGORY_KEY ||
        sub.category.trim() === activeCategory;

      const matchesSearch =
        normalizedQuery.length === 0 ||
        sub.name.toLocaleLowerCase(intlLocale).includes(normalizedQuery);

      return matchesCategory && matchesSearch;
    });
  }, [subscriptions, searchQuery, activeCategory, intlLocale]);

  const quotaProgressRatio = Math.min(
    1,
    activeCount / FREE_SUBSCRIPTION_LIMIT
  );

  const handleAddTap = () => {
    if (onOpenPaywall) {
      guardAction(onAddPress, onOpenPaywall);
    } else {
      onAddPress();
    }
  };

  const renderSubscriptionCard = ({ item }: { item: Subscription }) => {
    const formattedDate = formatDate(item.nextBillingDate);
    const relativeHint = item.isActive
      ? getRelativeDayHint(item.nextBillingDate)
      : null;

    return (
      <Pressable
        onPress={() => onEditSubscription(item)}
        accessibilityRole="button"
        accessibilityLabel={formatText(t.subscriptions.editAccessibility, {
          name: item.name,
        })}
        style={({ pressed }) => [
          styles.card,
          !item.isActive && styles.cardInactive,
          pressed && styles.pressed,
        ]}
      >
        <View
          style={[styles.accentStripe, { backgroundColor: item.accentColor }]}
        />

        <View style={styles.cardContent}>
          <View style={styles.cardTopRow}>
            <View style={styles.cardTitleWrap}>
              <View style={styles.nameRow}>
                <Text style={[styles.cardName, rtlText]} numberOfLines={1}>
                  {item.name}
                </Text>
                <View
                  style={[
                    styles.statusPill,
                    item.isActive
                      ? styles.statusPillActive
                      : styles.statusPillPaused,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      item.isActive
                        ? styles.statusPillTextActive
                        : styles.statusPillTextPaused,
                    ]}
                  >
                    {item.isActive ? t.common.active : t.common.paused}
                  </Text>
                </View>
              </View>
              <Text style={[styles.cardCategory, rtlText]} numberOfLines={1}>
                {item.category || t.common.general} ·{' '}
                {t.cycles[item.billingCycle]}
              </Text>
            </View>

            <Text style={styles.cardAmount}>
              {formatCurrency(item.amount, item.currency, intlLocale)}
            </Text>
          </View>

          <View style={styles.cardBottomRow}>
            <Text style={[styles.nextDateText, rtlText]} numberOfLines={1}>
              {formatText(t.subscriptions.nextPaymentLabel, {
                date: formattedDate,
              })}
            </Text>
            {relativeHint ? (
              <Text style={styles.relativeHintText}>{relativeHint}</Text>
            ) : (
              <Text style={styles.pausedHintText}>
                {t.subscriptions.pausedHint}
              </Text>
            )}
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.screen}>
      {/* Screen Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, rtlText]}>
          {t.subscriptions.title}
        </Text>
        <Text style={styles.headerCount}>
          {formatText(t.subscriptions.recordCount, {
            count: subscriptions.length,
          })}
        </Text>
      </View>

      {/* Free Tier Quota Banner */}
      <Pressable
        onPress={!isPro ? onOpenPaywall : undefined}
        disabled={isPro || !onOpenPaywall}
        style={({ pressed }) => [
          styles.quotaCard,
          hasReachedLimit && styles.quotaCardLimit,
          pressed && !isPro && onOpenPaywall && styles.pressed,
        ]}
      >
        <View style={styles.quotaRow}>
          <Text style={[styles.quotaText, rtlText]} numberOfLines={1}>
            {isPro
              ? t.subscriptions.proUnlimited
              : formatText(t.subscriptions.quotaUsed, {
                  used: activeCount,
                  limit: FREE_SUBSCRIPTION_LIMIT,
                })}
          </Text>
          {!isPro && onOpenPaywall ? (
            <Text
              style={[
                styles.quotaActionText,
                hasReachedLimit && styles.quotaActionTextDanger,
              ]}
            >
              {hasReachedLimit
                ? t.subscriptions.removeLimit
                : t.common.upgradeToPro}
            </Text>
          ) : null}
        </View>

        {!isPro ? (
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${quotaProgressRatio * 100}%` },
                hasReachedLimit && styles.progressFillLimit,
              ]}
            />
          </View>
        ) : null}
      </Pressable>

      {/* Instant Search Box */}
      <View style={styles.searchContainer}>
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t.subscriptions.searchPlaceholder}
          placeholderTextColor={COLORS.textMuted}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          textAlign={isRTL ? 'right' : 'left'}
          style={[styles.searchInput, rtlText]}
        />
        {searchQuery.length > 0 ? (
          <Pressable
            onPress={() => setSearchQuery('')}
            accessibilityRole="button"
            accessibilityLabel={t.subscriptions.clearSearch}
            style={styles.clearButton}
          >
            <Text style={styles.clearButtonText}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Category Filter Chips */}
      <View style={styles.chipsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsContent}
        >
          {categories.map((category) => {
            const isSelected = category === activeCategory;
            const displayLabel =
              category === ALL_CATEGORY_KEY ? t.common.all : category;
            return (
              <Pressable
                key={category}
                onPress={() => setSelectedCategory(category)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [
                  styles.chip,
                  isSelected && styles.chipSelected,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    isSelected && styles.chipTextSelected,
                  ]}
                >
                  {displayLabel}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Subscriptions List */}
      <FlatList
        data={filteredSubscriptions}
        keyExtractor={(item) => item.id}
        renderItem={renderSubscriptionCard}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>
              {subscriptions.length === 0
                ? t.subscriptions.emptyNoRecordsTitle
                : t.subscriptions.emptyNoMatchTitle}
            </Text>
            <Text style={styles.emptySubtitle}>
              {subscriptions.length === 0
                ? t.subscriptions.emptyNoRecordsSubtitle
                : t.subscriptions.emptyNoMatchSubtitle}
            </Text>
          </View>
        }
      />

      {/* Floating Add (+) Action Button */}
      <Pressable
        onPress={handleAddTap}
        accessibilityRole="button"
        accessibilityLabel={t.subscriptions.addAccessibility}
        style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
      >
        <Text style={styles.fabPlus}>+</Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  headerTitle: {
    color: COLORS.textPrimary,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  headerCount: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  quotaCard: {
    marginHorizontal: 20,
    marginBottom: 14,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 8,
  },
  quotaCardLimit: {
    borderColor: 'rgba(251, 113, 133, 0.4)',
  },
  quotaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  quotaText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  quotaActionText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  quotaActionTextDanger: {
    color: COLORS.danger,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.accent,
  },
  progressFillLimit: {
    backgroundColor: COLORS.danger,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 46,
  },
  searchInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  clearButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  clearButtonText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  chipsWrapper: {
    marginBottom: 12,
  },
  chipsContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  chip: {
    backgroundColor: COLORS.surface,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipSelected: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accent,
  },
  chipText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: COLORS.accent,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 96,
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  cardInactive: {
    opacity: 0.65,
  },
  accentStripe: {
    width: 5,
  },
  cardContent: {
    flex: 1,
    padding: 14,
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardTitleWrap: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardName: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statusPillActive: {
    backgroundColor: COLORS.accentSoft,
  },
  statusPillPaused: {
    backgroundColor: COLORS.surfaceElevated,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  statusPillTextActive: {
    color: COLORS.accent,
  },
  statusPillTextPaused: {
    color: COLORS.textMuted,
  },
  cardCategory: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    marginTop: 3,
  },
  cardAmount: {
    color: COLORS.textPrimary,
    fontSize: 16.5,
    fontWeight: '800',
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  nextDateText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    flex: 1,
  },
  relativeHintText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  pausedHintText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  emptyState: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
    marginTop: 8,
  },
  emptyTitle: {
    color: COLORS.textPrimary,
    fontSize: 15.5,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 12,
  },
  fabPlus: {
    color: COLORS.textOnAccent,
    fontSize: 30,
    fontWeight: '700',
    lineHeight: 32,
    marginTop: -2,
  },
  pressed: {
    opacity: 0.82,
  },
  rtlText: {
    writingDirection: 'rtl',
    textAlign: 'right',
  },
});

export default SubscriptionsScreen;
