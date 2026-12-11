import * as Notifications from 'expo-notifications';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { LanguagePickerModal } from '../components/LanguagePickerModal';
import { LegalModal, LegalTab } from '../components/LegalModal';
import { LEGAL_URLS } from '../config/legal';
import { useI18n } from '../i18n/I18nContext';
import { requestNotificationPermission } from '../services/notificationService';
import {
  getPlanDisplayName,
  PLAN_IDS,
  ProEntitlementState,
  restorePurchases,
  setDebugProOverride,
} from '../services/purchaseService';
import { FREE_SUBSCRIPTION_LIMIT } from '../storage/subscriptionStorage';

export interface SettingsScreenProps {
  entitlement: ProEntitlementState;
  activeSubscriptionCount: number;
  onOpenPaywall: () => void;
  onEntitlementChange: (nextEntitlement: ProEntitlementState) => void;
  onSyncReminders: () => Promise<void>;
  onResetAllData: () => Promise<void>;
}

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
  dangerBorder: 'rgba(251, 113, 133, 0.35)',
  border: 'rgba(255, 255, 255, 0.08)',
  textPrimary: '#F3F7FA',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  textOnAccent: '#071412',
} as const;

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  entitlement,
  activeSubscriptionCount,
  onOpenPaywall,
  onEntitlementChange,
  onSyncReminders,
  onResetAllData,
}) => {
  const { t, language, languageOption, isRTL, formatText } = useI18n();
  const { isPro, activeProductId } = entitlement;
  const rtlText = isRTL ? styles.rtlText : undefined;

  const [permissionStatus, setPermissionStatus] =
    useState<Notifications.PermissionStatus>(
      Notifications.PermissionStatus.UNDETERMINED
    );
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [showDeveloperTools, setShowDeveloperTools] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isResetArmed, setIsResetArmed] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isLegalVisible, setIsLegalVisible] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>('privacy');
  const [isLanguageModalVisible, setIsLanguageModalVisible] = useState(false);

  const activePlanTitle = useMemo(
    () => (isPro ? getPlanDisplayName(activeProductId, language) : null),
    [isPro, activeProductId, language]
  );

  const isLifetimePlan = activeProductId === PLAN_IDS.LIFETIME;

  const handleOpenLegal = (tab: LegalTab) => {
    setLegalTab(tab);
    setIsLegalVisible(true);
  };

  const handleOpenExternalUrl = async (url: string, label: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        t.paywall.linkErrorTitle,
        formatText(t.paywall.linkErrorUnsupported, { label })
      );
    }
  };

  const refreshNotificationStatus = useCallback(async () => {
    try {
      const response = await Notifications.getPermissionsAsync();
      setPermissionStatus(response.status);
      setCanAskAgain(response.canAskAgain ?? true);
    } catch {
      // Keep previous permission state if platform does not support notifications.
    }
  }, []);

  useEffect(() => {
    void refreshNotificationStatus();

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void refreshNotificationStatus();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [refreshNotificationStatus]);

  const isNotificationGranted =
    permissionStatus === Notifications.PermissionStatus.GRANTED;

  const handleRequestNotifications = async () => {
    const granted = await requestNotificationPermission();
    await refreshNotificationStatus();
    if (granted) {
      await onSyncReminders();
    }
  };

  const handleOpenSystemSettings = async () => {
    try {
      await Linking.openSettings();
    } catch {
      Alert.alert(
        t.settings.openSettingsErrorTitle,
        t.settings.openSettingsErrorMessage
      );
    }
  };

  const handleRestorePurchases = async () => {
    if (isRestoring) {
      return;
    }

    setIsRestoring(true);
    try {
      const outcome = await restorePurchases();
      if (outcome.cancelled) {
        return;
      }

      if (outcome.restored && outcome.entitlement.isPro) {
        onEntitlementChange(outcome.entitlement);
        Alert.alert(
          t.settings.restoreSuccessTitle,
          t.settings.restoreSuccessMessage
        );
      } else if (outcome.errorMessage) {
        Alert.alert(t.settings.restoreFailedTitle, outcome.errorMessage);
      } else {
        onEntitlementChange(outcome.entitlement);
        Alert.alert(t.settings.restoreNoneTitle, t.settings.restoreNoneMessage);
      }
    } finally {
      setIsRestoring(false);
    }
  };

  const handleDebugProToggle = async (nextValue: boolean) => {
    if (!__DEV__) {
      return;
    }

    const updated = await setDebugProOverride(nextValue);
    onEntitlementChange(updated);
  };

  const executeReset = async () => {
    if (isResetting) {
      return;
    }

    setIsResetting(true);
    try {
      await onResetAllData();
      setIsResetArmed(false);
    } finally {
      setIsResetting(false);
    }
  };

  const handleResetTap = () => {
    if (isResetting) {
      return;
    }

    if (!isResetArmed) {
      setIsResetArmed(true);
      return;
    }

    Alert.alert(
      t.settings.resetConfirmTitle,
      t.settings.resetConfirmMessage,
      [
        {
          text: t.common.cancel,
          style: 'cancel',
          onPress: () => setIsResetArmed(false),
        },
        {
          text: t.settings.resetConfirmYes,
          style: 'destructive',
          onPress: () => {
            void executeReset();
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.headerTitle, rtlText]}>{t.settings.title}</Text>

      {/* Pro Status Card */}
      <View style={[styles.card, isPro && styles.cardProActive]}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.titleBlock}>
            <Text style={[styles.cardTitle, rtlText]}>
              {isPro ? activePlanTitle : t.settings.freePlanTitle}
            </Text>
            <Text style={[styles.cardSubtitle, rtlText]}>
              {isPro
                ? t.settings.proPlanSubtitle
                : formatText(t.settings.freePlanSubtitle, {
                    count: activeSubscriptionCount,
                    limit: FREE_SUBSCRIPTION_LIMIT,
                  })}
            </Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              isPro ? styles.badgeMint : styles.badgeNeutral,
            ]}
          >
            <Text
              style={[
                styles.statusBadgeText,
                isPro ? styles.badgeTextMint : styles.badgeTextNeutral,
              ]}
            >
              {isPro ? t.common.proActive : t.common.free}
            </Text>
          </View>
        </View>

        {!isPro ? (
          <View style={styles.proActionsStack}>
            <Pressable
              onPress={onOpenPaywall}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.upgradeButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.upgradeButtonText}>
                {t.settings.upgradeButton}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                void handleRestorePurchases();
              }}
              disabled={isRestoring}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.outlineButton,
                pressed && !isRestoring && styles.pressed,
              ]}
            >
              {isRestoring ? (
                <ActivityIndicator size="small" color={COLORS.accent} />
              ) : (
                <Text style={styles.outlineButtonText}>
                  {t.settings.restoreButton}
                </Text>
              )}
            </Pressable>
          </View>
        ) : !isLifetimePlan ? (
          <Pressable
            onPress={() => {
              void handleOpenExternalUrl(
                LEGAL_URLS.manageSubscriptions,
                t.settings.manageSubscriptionLabel
              );
            }}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.outlineButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.outlineButtonText}>
              {t.settings.manageSubscriptionButton}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Language Selector Card */}
      <View style={styles.card}>
        <View>
          <Text style={[styles.cardTitle, rtlText]}>
            {t.settings.languageCardTitle}
          </Text>
          <Text style={[styles.cardSubtitle, rtlText]}>
            {t.settings.languageCardSubtitle}
          </Text>
        </View>

        <View style={styles.legalList}>
          <Pressable
            onPress={() => setIsLanguageModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={`${t.settings.languageRowLabel}: ${languageOption.nativeName}`}
            style={({ pressed }) => [
              styles.languageRow,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.legalRowTitle, rtlText]}>
              {t.settings.languageRowLabel}
            </Text>
            <View style={styles.languageValueWrap}>
              <View style={styles.languageValuePill}>
                <Text style={styles.languageValueText}>
                  {languageOption.nativeName}
                </Text>
              </View>
              <Text style={styles.legalChevron}>›</Text>
            </View>
          </Pressable>
        </View>
      </View>

      {/* Notification Permission Card */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.titleBlock}>
            <Text style={[styles.cardTitle, rtlText]}>
              {t.settings.notificationsTitle}
            </Text>
            <Text style={[styles.cardSubtitle, rtlText]}>
              {isNotificationGranted
                ? t.settings.notificationsGrantedSubtitle
                : t.settings.notificationsNeededSubtitle}
            </Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              isNotificationGranted
                ? styles.badgeMint
                : permissionStatus === Notifications.PermissionStatus.DENIED
                  ? styles.badgeDanger
                  : styles.badgeWarning,
            ]}
          >
            <Text
              style={[
                styles.statusBadgeText,
                isNotificationGranted
                  ? styles.badgeTextMint
                  : permissionStatus === Notifications.PermissionStatus.DENIED
                    ? styles.badgeTextDanger
                    : styles.badgeTextWarning,
              ]}
            >
              {isNotificationGranted
                ? t.settings.statusOn
                : permissionStatus === Notifications.PermissionStatus.DENIED
                  ? t.settings.statusOff
                  : t.settings.statusPending}
            </Text>
          </View>
        </View>

        {!isNotificationGranted ? (
          <View style={styles.actionRow}>
            {canAskAgain ? (
              <Pressable
                onPress={() => {
                  void handleRequestNotifications();
                }}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryButtonText}>
                  {t.settings.requestPermissionButton}
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => {
                void handleOpenSystemSettings();
              }}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.outlineButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.outlineButtonText}>
                {t.settings.openSettingsButton}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Privacy & Legal Disclosure Card */}
      <View style={styles.card}>
        <View>
          <Text style={[styles.cardTitle, rtlText]}>
            {t.settings.legalCardTitle}
          </Text>
          <Text style={[styles.cardSubtitle, rtlText]}>
            {t.settings.legalCardSubtitle}
          </Text>
        </View>

        <View style={styles.legalList}>
          <Pressable
            onPress={() => handleOpenLegal('privacy')}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.legalRow,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.titleBlock}>
              <Text style={[styles.legalRowTitle, rtlText]}>
                {t.settings.privacyRowTitle}
              </Text>
              <Text style={[styles.legalRowSubtitle, rtlText]}>
                {t.settings.privacyRowSubtitle}
              </Text>
            </View>
            <Text style={styles.legalChevron}>›</Text>
          </Pressable>

          <View style={styles.legalDivider} />

          <Pressable
            onPress={() => handleOpenLegal('kvkk')}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.legalRow,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.titleBlock}>
              <Text style={[styles.legalRowTitle, rtlText]}>
                {t.settings.kvkkRowTitle}
              </Text>
              <Text style={[styles.legalRowSubtitle, rtlText]}>
                {t.settings.kvkkRowSubtitle}
              </Text>
            </View>
            <Text style={styles.legalChevron}>›</Text>
          </Pressable>

          <View style={styles.legalDivider} />

          <Pressable
            onPress={() => {
              void handleOpenExternalUrl(
                LEGAL_URLS.termsOfUse,
                t.settings.termsRowTitle
              );
            }}
            accessibilityRole="link"
            style={({ pressed }) => [
              styles.legalRow,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.titleBlock}>
              <Text style={[styles.legalRowTitle, rtlText]}>
                {t.settings.termsRowTitle}
              </Text>
              <Text style={[styles.legalRowSubtitle, rtlText]}>
                {t.settings.termsRowSubtitle}
              </Text>
            </View>
            <Text style={styles.legalChevron}>›</Text>
          </Pressable>
        </View>
      </View>

      {/* Developer / QA Override Section — strictly excluded from production builds */}
      {__DEV__ ? (
        <View style={styles.card}>
          <Pressable
            onPress={() => setShowDeveloperTools((prev) => !prev)}
            accessibilityRole="button"
            style={styles.collapsibleHeader}
          >
            <View style={styles.titleBlock}>
              <Text style={[styles.cardTitle, rtlText]}>
                {t.settings.devTitle}
              </Text>
              <Text style={[styles.cardSubtitle, rtlText]}>
                {t.settings.devSubtitle}
              </Text>
            </View>
            <Text style={styles.chevron}>{showDeveloperTools ? '▲' : '▼'}</Text>
          </Pressable>

          {showDeveloperTools ? (
            <View style={styles.devPanel}>
              <View style={styles.devSwitchRow}>
                <View style={styles.titleBlock}>
                  <Text style={[styles.devLabel, rtlText]}>
                    {t.settings.devOverrideLabel}
                  </Text>
                  <Text style={[styles.devHint, rtlText]}>
                    {t.settings.devOverrideHint}
                  </Text>
                </View>
                <Switch
                  value={isPro}
                  onValueChange={(value) => {
                    void handleDebugProToggle(value);
                  }}
                  trackColor={{ false: '#233140', true: COLORS.accentSoft }}
                  thumbColor={isPro ? COLORS.accent : '#94A3B8'}
                />
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Double-Confirmed Data Reset Card */}
      <View style={styles.dangerCard}>
        <Text style={[styles.dangerTitle, rtlText]}>
          {t.settings.resetTitle}
        </Text>
        <Text style={[styles.cardSubtitle, rtlText]}>
          {t.settings.resetSubtitle}
        </Text>

        <View style={styles.resetActionRow}>
          <Pressable
            onPress={handleResetTap}
            disabled={isResetting}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.dangerButton,
              isResetArmed && styles.dangerButtonArmed,
              pressed && !isResetting && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.dangerButtonText,
                isResetArmed && styles.dangerButtonTextArmed,
              ]}
            >
              {isResetting
                ? t.settings.resettingButton
                : isResetArmed
                  ? t.settings.resetArmedButton
                  : t.settings.resetButton}
            </Text>
          </Pressable>

          {isResetArmed && !isResetting ? (
            <Pressable
              onPress={() => setIsResetArmed(false)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.cancelResetButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.cancelResetText}>{t.common.cancel}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <Text style={styles.footerNote}>{t.settings.footerNote}</Text>

      <LanguagePickerModal
        visible={isLanguageModalVisible}
        onClose={() => setIsLanguageModalVisible(false)}
      />

      <LegalModal
        visible={isLegalVisible}
        initialTab={legalTab}
        onClose={() => setIsLegalVisible(false)}
      />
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
    paddingBottom: 40,
    gap: 14,
  },
  headerTitle: {
    color: COLORS.textPrimary,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 14,
  },
  cardProActive: {
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.surfaceElevated,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleBlock: {
    flex: 1,
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  cardSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeMint: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  badgeNeutral: {
    backgroundColor: COLORS.surfaceElevated,
  },
  badgeWarning: {
    backgroundColor: COLORS.warningSoft,
  },
  badgeDanger: {
    backgroundColor: COLORS.dangerSoft,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  badgeTextMint: {
    color: COLORS.accent,
  },
  badgeTextNeutral: {
    color: COLORS.textSecondary,
  },
  badgeTextWarning: {
    color: COLORS.warning,
  },
  badgeTextDanger: {
    color: COLORS.danger,
  },
  proActionsStack: {
    gap: 10,
  },
  upgradeButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 13,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upgradeButtonText: {
    color: COLORS.textOnAccent,
    fontSize: 14.5,
    fontWeight: '800',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 12,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: COLORS.accent,
    fontSize: 13.5,
    fontWeight: '700',
  },
  outlineButton: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineButtonText: {
    color: COLORS.textPrimary,
    fontSize: 13.5,
    fontWeight: '700',
  },
  collapsibleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  legalList: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 6,
  },
  legalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 12,
  },
  languageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 2,
    gap: 12,
  },
  languageValueWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  languageValuePill: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  languageValueText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  legalRowTitle: {
    color: COLORS.textPrimary,
    fontSize: 14.5,
    fontWeight: '700',
  },
  legalRowSubtitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  legalChevron: {
    color: COLORS.accent,
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 24,
  },
  legalDivider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  chevron: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  devPanel: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 14,
  },
  devSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  devLabel: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  devHint: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  dangerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    padding: 16,
    gap: 12,
  },
  dangerTitle: {
    color: COLORS.danger,
    fontSize: 16,
    fontWeight: '700',
  },
  resetActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dangerButton: {
    flex: 1,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerButtonArmed: {
    backgroundColor: COLORS.danger,
    borderColor: COLORS.danger,
  },
  dangerButtonText: {
    color: COLORS.danger,
    fontSize: 13.5,
    fontWeight: '800',
  },
  dangerButtonTextArmed: {
    color: '#0A0F14',
  },
  cancelResetButton: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelResetText: {
    color: COLORS.textSecondary,
    fontSize: 13.5,
    fontWeight: '700',
  },
  footerNote: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
  pressed: {
    opacity: 0.82,
  },
  rtlText: {
    writingDirection: 'rtl',
    textAlign: 'right',
  },
});

export default SettingsScreen;
