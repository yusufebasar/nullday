import * as Notifications from 'expo-notifications';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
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

import { LegalModal, LegalTab } from '../components/LegalModal';
import { requestNotificationPermission } from '../services/notificationService';
import {
  getOfferings,
  PlanId,
  setDebugProOverride,
} from '../services/purchaseService';
import { FREE_SUBSCRIPTION_LIMIT } from '../storage/subscriptionStorage';

export interface SettingsScreenProps {
  isPro: boolean;
  activePlanId: PlanId | null;
  activeSubscriptionCount: number;
  onOpenPaywall: () => void;
  onProStatusChange: (isPro: boolean, planId: PlanId | null) => void;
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
  isPro,
  activePlanId,
  activeSubscriptionCount,
  onOpenPaywall,
  onProStatusChange,
  onSyncReminders,
  onResetAllData,
}) => {
  const [permissionStatus, setPermissionStatus] =
    useState<Notifications.PermissionStatus>(
      Notifications.PermissionStatus.UNDETERMINED
    );
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [showDeveloperTools, setShowDeveloperTools] = useState(false);
  const [isResetArmed, setIsResetArmed] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isLegalVisible, setIsLegalVisible] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>('privacy');

  const handleOpenLegal = (tab: LegalTab) => {
    setLegalTab(tab);
    setIsLegalVisible(true);
  };

  const activePlanTitle = useMemo(() => {
    if (!isPro) {
      return null;
    }
    const offering = getOfferings().find((item) => item.id === activePlanId);
    return offering ? offering.title : 'Nullday Pro';
  }, [isPro, activePlanId]);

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
        'Ayarlar Açılamadı',
        'Lütfen cihazınızın Ayarlar > Bildirimler bölümünden Nullday bildirimlerini etkinleştirin.'
      );
    }
  };

  const handleDebugProToggle = async (nextValue: boolean) => {
    const updated = await setDebugProOverride(nextValue);
    onProStatusChange(updated, updated ? 'renewo_pro_yearly' : null);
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
      'Tüm Verileri Sıfırla',
      'Kayıtlı tüm abonelikler ve planlanmış hatırlatıcılar kalıcı olarak silinecek. Devam etmek istediğine emin misin?',
      [
        {
          text: 'Vazgeç',
          style: 'cancel',
          onPress: () => setIsResetArmed(false),
        },
        {
          text: 'Evet, Sıfırla',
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
      <Text style={styles.headerTitle}>Ayarlar</Text>

      {/* Pro Status Card */}
      <View style={[styles.card, isPro && styles.cardProActive]}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.titleBlock}>
            <Text style={styles.cardTitle}>
              {isPro ? activePlanTitle : 'Ücretsiz Plan'}
            </Text>
            <Text style={styles.cardSubtitle}>
              {isPro
                ? 'Sınırsız abonelik, erken uyarılar ve tüm Pro araçlar aktif.'
                : `${activeSubscriptionCount} / ${FREE_SUBSCRIPTION_LIMIT} aktif abonelik hakkı kullanılıyor.`}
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
              {isPro ? 'PRO AKTİF' : 'ÜCRETSİZ'}
            </Text>
          </View>
        </View>

        {!isPro ? (
          <Pressable
            onPress={onOpenPaywall}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.upgradeButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.upgradeButtonText}>
              Nullday Pro&apos;ya Yükselt
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Notification Permission Card */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.titleBlock}>
            <Text style={styles.cardTitle}>Bildirim İzni</Text>
            <Text style={styles.cardSubtitle}>
              {isNotificationGranted
                ? 'Yenileme hatırlatıcıları yerel saatle 09:00 için hazır.'
                : 'Yaklaşan fatura uyarıları için bildirim izni gerekiyor.'}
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
                ? 'AÇIK'
                : permissionStatus === Notifications.PermissionStatus.DENIED
                  ? 'KAPALI'
                  : 'BEKLİYOR'}
            </Text>
          </View>
        </View>

        {!isNotificationGranted ? (
          <View style={styles.actionRow}>
            {canAskAgain ? (
              <Pressable
                onPress={handleRequestNotifications}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryButtonText}>İzin İste</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={handleOpenSystemSettings}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.outlineButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.outlineButtonText}>Ayarları Aç</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Privacy & Legal Disclosure Card */}
      <View style={styles.card}>
        <View>
          <Text style={styles.cardTitle}>Gizlilik ve Yasal</Text>
          <Text style={styles.cardSubtitle}>
            Cihaz içi veri saklama, bildirim ve satın alma bilgilendirmeleri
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
              <Text style={styles.legalRowTitle}>Gizlilik Politikası</Text>
              <Text style={styles.legalRowSubtitle}>
                Privacy Policy · Sıfır sunucu ve cihaz içi saklama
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
              <Text style={styles.legalRowTitle}>KVKK Bilgilendirmesi</Text>
              <Text style={styles.legalRowSubtitle}>
                6698 sayılı Kanun kapsamında aydınlatma metni
              </Text>
            </View>
            <Text style={styles.legalChevron}>›</Text>
          </Pressable>
        </View>
      </View>

      {/* Developer / QA Override Section */}
      <View style={styles.card}>
        <Pressable
          onPress={() => setShowDeveloperTools((prev) => !prev)}
          accessibilityRole="button"
          style={styles.collapsibleHeader}
        >
          <View style={styles.titleBlock}>
            <Text style={styles.cardTitle}>Geliştirici / Test Alanı</Text>
            <Text style={styles.cardSubtitle}>
              Pro kilidi ve satın alma akışını cihazda test et
            </Text>
          </View>
          <Text style={styles.chevron}>{showDeveloperTools ? '▲' : '▼'}</Text>
        </Pressable>

        {showDeveloperTools ? (
          <View style={styles.devPanel}>
            <View style={styles.devSwitchRow}>
              <View style={styles.titleBlock}>
                <Text style={styles.devLabel}>Debug Pro Override</Text>
                <Text style={styles.devHint}>
                  StoreKit 2 olmadan tek dokunuşla Pro durumunu değiştirir.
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

      {/* Double-Confirmed Data Reset Card */}
      <View style={styles.dangerCard}>
        <Text style={styles.dangerTitle}>Verileri Sıfırla</Text>
        <Text style={styles.cardSubtitle}>
          Tüm yerel abonelik kayıtlarını ve planlanmış hatırlatıcıları cihazdan
          kalıcı olarak temizler.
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
                ? 'Sıfırlanıyor...'
                : isResetArmed
                  ? 'Onaylamak İçin Tekrar Dokun'
                  : 'Tüm Verileri Sıfırla'}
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
              <Text style={styles.cancelResetText}>Vazgeç</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <Text style={styles.footerNote}>
        Nullday v1.0 · Sıfır sunucu, %100 cihaz içi gizlilik
      </Text>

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
});

export default SettingsScreen;
