import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  getOfferings,
  PLAN_IDS,
  PlanId,
  PlanOffering,
  purchasePlan,
  restorePurchases,
} from '../services/purchaseService';
import { FREE_SUBSCRIPTION_LIMIT } from '../storage/subscriptionStorage';

export interface PaywallModalProps {
  visible: boolean;
  onClose: () => void;
  onPurchaseSuccess: (planId: string) => void;
  onRestoreSuccess?: () => void;
  limitReached?: boolean;
  activeCount?: number;
}

const PRO_BENEFITS: readonly { title: string; detail: string }[] = [
  {
    title: 'Sınırsız Abonelik Takibi',
    detail: 'Ücretsiz 5 abonelik sınırını kaldırın, tüm faturalarınızı tek yerden yönetin.',
  },
  {
    title: 'Özel Erken Uyarılar (1, 3, 7 Gün)',
    detail: 'Yenileme gününden dilediğiniz kadar önce yerel bildirimle hazırlıklı olun.',
  },
  {
    title: 'Kategori Kırılımları',
    detail: 'Eğlence, müzik, bulut ve üretkenlik harcamalarınızı net biçimde analiz edin.',
  },
];

const COLORS = {
  background: '#0A0F14',
  surface: '#111922',
  surfaceElevated: '#16222E',
  accent: '#2EF2C5',
  accentSoft: 'rgba(46, 242, 197, 0.12)',
  accentBorder: 'rgba(46, 242, 197, 0.45)',
  border: 'rgba(255, 255, 255, 0.08)',
  textPrimary: '#F3F7FA',
  textSecondary: '#94A3B8',
  textOnAccent: '#071412',
  error: '#FB7185',
} as const;

export const PaywallModal: React.FC<PaywallModalProps> = ({
  visible,
  onClose,
  onPurchaseSuccess,
  onRestoreSuccess,
  limitReached = false,
  activeCount = FREE_SUBSCRIPTION_LIMIT,
}) => {
  const offerings = useMemo<PlanOffering[]>(() => getOfferings(), []);
  const [selectedPlanId, setSelectedPlanId] = useState<PlanId>(PLAN_IDS.YEARLY);
  const selectedOffering = useMemo(
    () => offerings.find((item) => item.id === selectedPlanId) ?? offerings[0],
    [offerings, selectedPlanId]
  );
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const isBusy = isPurchasing || isRestoring;

  const displayedCount = Math.min(activeCount, FREE_SUBSCRIPTION_LIMIT);
  const headline = limitReached
    ? `${displayedCount}/${FREE_SUBSCRIPTION_LIMIT} Ücretsiz Hak Doldu`
    : "Nullday Pro'ya Geçin";

  const subheadline = limitReached
    ? 'Daha fazla abonelik eklemek ve tüm akıllı takip araçlarını açmak için Pro plana geçin.'
    : 'Sıfır sunucu, tam gizlilik ve sınırsız abonelik kontrolü cihazınızda.';

  const handlePurchase = async () => {
    if (isBusy) {
      return;
    }

    setStatusMessage(null);
    setIsError(false);
    setIsPurchasing(true);

    try {
      const result = await purchasePlan(selectedPlanId);
      if (result.success && result.isPro) {
        onPurchaseSuccess(result.planId);
      }
    } catch {
      setIsError(true);
      setStatusMessage('Satın alma tamamlanamadı. Lütfen tekrar deneyin.');
    } finally {
      setIsPurchasing(false);
    }
  };

  const handleRestore = async () => {
    if (isBusy) {
      return;
    }

    setStatusMessage(null);
    setIsError(false);
    setIsRestoring(true);

    try {
      const result = await restorePurchases();
      if (result.restored && result.isPro) {
        setStatusMessage('Nullday Pro erişiminiz geri yüklendi.');
        if (onRestoreSuccess) {
          onRestoreSuccess();
        } else {
          onPurchaseSuccess(selectedPlanId);
        }
      } else {
        setIsError(false);
        setStatusMessage('Geri yüklenecek aktif bir Pro satın alımı bulunamadı.');
      }
    } catch {
      setIsError(true);
      setStatusMessage('Geri yükleme sırasında bir sorun oluştu.');
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.container}>
          <View style={styles.headerRow}>
            <View style={styles.proPill}>
              <Text style={styles.proPillText}>NULLDAY PRO</Text>
            </View>
            <Pressable
              onPress={onClose}
              disabled={isBusy}
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.closeButtonText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <Text style={styles.title}>{headline}</Text>
            <Text style={styles.subtitle}>{subheadline}</Text>

            <View style={styles.benefitsCard}>
              {PRO_BENEFITS.map((benefit) => (
                <View key={benefit.title} style={styles.benefitRow}>
                  <View style={styles.checkBadge}>
                    <Text style={styles.checkMark}>✓</Text>
                  </View>
                  <View style={styles.benefitTextWrap}>
                    <Text style={styles.benefitTitle}>{benefit.title}</Text>
                    <Text style={styles.benefitDetail}>{benefit.detail}</Text>
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.plansSection}>
              {offerings.map((plan) => {
                const isSelected = plan.id === selectedPlanId;

                return (
                  <Pressable
                    key={plan.id}
                    onPress={() => {
                      setSelectedPlanId(plan.id);
                      setStatusMessage(null);
                    }}
                    disabled={isBusy}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    style={({ pressed }) => [
                      styles.planCard,
                      isSelected && styles.planCardSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.planTopRow}>
                      <View style={styles.planTitleGroup}>
                        <View
                          style={[
                            styles.radioOuter,
                            isSelected && styles.radioOuterSelected,
                          ]}
                        >
                          {isSelected ? <View style={styles.radioInner} /> : null}
                        </View>
                        <Text style={styles.planTitle}>{plan.title}</Text>
                        {plan.badge ? (
                          <View
                            style={[
                              styles.planBadge,
                              plan.isRecommended && styles.planBadgeRecommended,
                            ]}
                          >
                            <Text
                              style={[
                                styles.planBadgeText,
                                plan.isRecommended &&
                                  styles.planBadgeTextRecommended,
                              ]}
                            >
                              {plan.badge}
                            </Text>
                          </View>
                        ) : null}
                        {plan.savingsBadge ? (
                          <View style={styles.savingsBadge}>
                            <Text style={styles.savingsBadgeText}>
                              {plan.savingsBadge}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.priceGroup}>
                        <Text style={styles.planPrice}>{plan.price}</Text>
                        <Text style={styles.planPeriod}>{plan.periodLabel}</Text>
                      </View>
                    </View>

                    <Text style={styles.planDescription}>{plan.description}</Text>
                  </Pressable>
                );
              })}
            </View>

            {statusMessage ? (
              <Text
                style={[
                  styles.statusMessage,
                  isError ? styles.statusError : styles.statusInfo,
                ]}
              >
                {statusMessage}
              </Text>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={handlePurchase}
              disabled={isBusy}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.primaryButton,
                isBusy && styles.buttonDisabled,
                pressed && !isBusy && styles.pressed,
              ]}
            >
              {isPurchasing ? (
                <ActivityIndicator color={COLORS.textOnAccent} />
              ) : (
                <Text style={styles.primaryButtonText}>
                  {selectedOffering
                    ? `Satın Al · ${selectedOffering.price} ${selectedOffering.periodLabel}`
                    : 'Satın Al'}
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={handleRestore}
              disabled={isBusy}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.restoreButton,
                pressed && !isBusy && styles.pressed,
              ]}
            >
              {isRestoring ? (
                <ActivityIndicator size="small" color={COLORS.accent} />
              ) : (
                <Text style={styles.restoreButtonText}>
                  Satın Almayı Geri Yükle (Restore Purchases)
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 6, 10, 0.82)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    maxHeight: '92%',
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  proPill: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  proPillText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    color: COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
  scrollContent: {
    paddingBottom: 12,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
  },
  benefitsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 14,
    marginBottom: 20,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  checkBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkMark: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '800',
  },
  benefitTextWrap: {
    flex: 1,
  },
  benefitTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  benefitDetail: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  plansSection: {
    gap: 12,
  },
  planCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    padding: 15,
  },
  planCardSelected: {
    backgroundColor: COLORS.surfaceElevated,
    borderColor: COLORS.accent,
  },
  planTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 6,
  },
  planTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    flex: 1,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: COLORS.accent,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.accent,
  },
  planTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  planBadge: {
    backgroundColor: 'rgba(148, 163, 184, 0.14)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  planBadgeRecommended: {
    backgroundColor: COLORS.accent,
  },
  planBadgeText: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    fontWeight: '700',
  },
  planBadgeTextRecommended: {
    color: COLORS.textOnAccent,
  },
  savingsBadge: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  savingsBadgeText: {
    color: COLORS.accent,
    fontSize: 10.5,
    fontWeight: '700',
  },
  priceGroup: {
    alignItems: 'flex-end',
  },
  planPrice: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  planPeriod: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  planDescription: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 17,
    paddingLeft: 28,
  },
  statusMessage: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 14,
  },
  statusInfo: {
    color: COLORS.accent,
  },
  statusError: {
    color: COLORS.error,
  },
  footer: {
    paddingTop: 12,
    gap: 10,
  },
  primaryButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 14,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: COLORS.textOnAccent,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  restoreButton: {
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restoreButtonText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.82,
  },
});

export default PaywallModal;
