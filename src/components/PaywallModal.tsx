import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PACKAGE_TYPE, PurchasesPackage } from 'react-native-purchases';

import { LEGAL_URLS } from '../config/legal';
import { useI18n } from '../i18n/I18nContext';
import { Translations } from '../i18n/types';
import {
  fetchOfferingPackages,
  isLifetimePackage,
  isMonthlyPackage,
  isYearlyPackage,
  ProEntitlementState,
  purchasePackage,
  PurchaseUserFacingError,
  restorePurchases,
} from '../services/purchaseService';
import { FREE_SUBSCRIPTION_LIMIT } from '../storage/subscriptionStorage';

export interface PaywallModalProps {
  visible: boolean;
  onClose: () => void;
  onEntitlementChange: (entitlement: ProEntitlementState) => void;
  limitReached?: boolean;
  activeCount?: number;
}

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
  textMuted: '#64748B',
  textOnAccent: '#071412',
  error: '#FB7185',
} as const;

function getFallbackPackageTitle(
  pkg: PurchasesPackage,
  t: Translations
): string {
  if (isYearlyPackage(pkg)) {
    return t.purchases.planYearly;
  }
  if (isMonthlyPackage(pkg)) {
    return t.purchases.planMonthly;
  }
  if (isLifetimePackage(pkg)) {
    return t.purchases.planLifetime;
  }
  return t.purchases.planDefault;
}

function getPackagePeriodLabel(pkg: PurchasesPackage, t: Translations): string {
  if (isYearlyPackage(pkg)) {
    return t.paywall.perYear;
  }
  if (isMonthlyPackage(pkg)) {
    return t.paywall.perMonth;
  }
  if (isLifetimePackage(pkg)) {
    return t.paywall.oneTime;
  }
  if (pkg.packageType === PACKAGE_TYPE.WEEKLY) {
    return t.paywall.perWeek;
  }
  return '';
}

function computeYearlySavingsPercent(
  packages: readonly PurchasesPackage[]
): number | null {
  const yearly = packages.find(isYearlyPackage);
  const monthly = packages.find(isMonthlyPackage);

  if (
    !yearly ||
    !monthly ||
    monthly.product.price <= 0 ||
    yearly.product.price <= 0
  ) {
    return null;
  }

  const annualFromMonthly = monthly.product.price * 12;
  const savings = Math.round(
    (1 - yearly.product.price / annualFromMonthly) * 100
  );

  return savings >= 5 ? savings : null;
}

export const PaywallModal: React.FC<PaywallModalProps> = ({
  visible,
  onClose,
  onEntitlementChange,
  limitReached = false,
  activeCount = FREE_SUBSCRIPTION_LIMIT,
}) => {
  const { t, formatText, isRTL } = useI18n();

  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [selectedIdentifier, setSelectedIdentifier] = useState<string | null>(
    null
  );
  const [isLoadingOfferings, setIsLoadingOfferings] = useState(false);
  const [offeringsError, setOfferingsError] = useState<string | null>(null);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const isBusy = isPurchasing || isRestoring;

  const loadOfferings = useCallback(async () => {
    setIsLoadingOfferings(true);
    setOfferingsError(null);
    setStatusMessage(null);
    setIsError(false);

    try {
      const fetched = await fetchOfferingPackages();
      setPackages(fetched);

      if (fetched.length === 0) {
        setSelectedIdentifier(null);
        setOfferingsError(t.paywall.emptyError);
        return;
      }

      const defaultPkg = fetched.find(isYearlyPackage) ?? fetched[0];
      setSelectedIdentifier(defaultPkg.identifier);
    } catch (error) {
      setPackages([]);
      setSelectedIdentifier(null);
      setOfferingsError(
        error instanceof PurchaseUserFacingError &&
          error.message.trim().length > 0
          ? error.message
          : t.paywall.loadErrorFallback
      );
    } finally {
      setIsLoadingOfferings(false);
    }
  }, [t.paywall.emptyError, t.paywall.loadErrorFallback]);

  useEffect(() => {
    if (visible) {
      void loadOfferings();
    }
  }, [visible, loadOfferings]);

  const selectedPackage = useMemo(
    () =>
      packages.find((pkg) => pkg.identifier === selectedIdentifier) ??
      packages[0] ??
      null,
    [packages, selectedIdentifier]
  );

  const yearlySavingsPercent = useMemo(
    () => computeYearlySavingsPercent(packages),
    [packages]
  );

  const displayedCount = Math.min(activeCount, FREE_SUBSCRIPTION_LIMIT);
  const headline = limitReached
    ? formatText(t.paywall.limitHeadline, {
        count: displayedCount,
        limit: FREE_SUBSCRIPTION_LIMIT,
      })
    : t.paywall.upgradeHeadline;

  const subheadline = limitReached
    ? t.paywall.limitSubheadline
    : t.paywall.upgradeSubheadline;

  const handleOpenExternalUrl = async (url: string, label: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert(
          t.paywall.linkErrorTitle,
          formatText(t.paywall.linkErrorUnsupported, { label })
        );
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        t.paywall.linkErrorTitle,
        formatText(t.paywall.linkErrorGeneric, { label })
      );
    }
  };

  const handlePurchase = async () => {
    if (isBusy || isLoadingOfferings || !selectedPackage) {
      return;
    }

    setStatusMessage(null);
    setIsError(false);
    setIsPurchasing(true);

    try {
      const outcome = await purchasePackage(selectedPackage);
      if (outcome.status === 'cancelled') {
        return;
      }

      if (outcome.status === 'success' && outcome.entitlement.isPro) {
        onEntitlementChange(outcome.entitlement);
        onClose();
        return;
      }

      setIsError(true);
      setStatusMessage(outcome.errorMessage ?? t.purchases.errGeneric);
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
      const outcome = await restorePurchases();
      if (outcome.cancelled) {
        return;
      }

      if (outcome.restored && outcome.entitlement.isPro) {
        onEntitlementChange(outcome.entitlement);
        onClose();
        return;
      }

      if (outcome.errorMessage) {
        setIsError(true);
        setStatusMessage(outcome.errorMessage);
      } else {
        onEntitlementChange(outcome.entitlement);
        setIsError(false);
        setStatusMessage(t.paywall.restoreNoneFound);
      }
    } finally {
      setIsRestoring(false);
    }
  };

  const selectedPeriodLabel = selectedPackage
    ? getPackagePeriodLabel(selectedPackage, t)
    : '';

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
              <Text style={styles.proPillText}>{t.paywall.pill}</Text>
            </View>
            <Pressable
              onPress={onClose}
              disabled={isBusy}
              accessibilityRole="button"
              accessibilityLabel={t.common.close}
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
            <Text style={[styles.title, isRTL && styles.rtlText]}>
              {headline}
            </Text>
            <Text style={[styles.subtitle, isRTL && styles.rtlText]}>
              {subheadline}
            </Text>

            <View style={styles.benefitsCard}>
              {t.paywall.benefits.map((benefit) => (
                <View key={benefit.title} style={styles.benefitRow}>
                  <View style={styles.checkBadge}>
                    <Text style={styles.checkMark}>✓</Text>
                  </View>
                  <View style={styles.benefitTextWrap}>
                    <Text
                      style={[styles.benefitTitle, isRTL && styles.rtlText]}
                    >
                      {benefit.title}
                    </Text>
                    <Text
                      style={[styles.benefitDetail, isRTL && styles.rtlText]}
                    >
                      {benefit.detail}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Dynamic RevenueCat Packages */}
            {isLoadingOfferings ? (
              <View style={styles.stateBox}>
                <ActivityIndicator size="large" color={COLORS.accent} />
                <Text style={styles.stateTitle}>{t.paywall.loadingTitle}</Text>
                <Text style={styles.stateSubtitle}>
                  {t.paywall.loadingSubtitle}
                </Text>
              </View>
            ) : offeringsError || packages.length === 0 ? (
              <View style={styles.stateBox}>
                <Text style={styles.stateTitle}>{t.paywall.errorTitle}</Text>
                <Text style={styles.stateSubtitle}>
                  {offeringsError ?? t.paywall.emptyError}
                </Text>
                <Pressable
                  onPress={() => {
                    void loadOfferings();
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.retryButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.retryButtonText}>{t.common.retry}</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.plansSection}>
                {packages.map((pkg) => {
                  const isSelected =
                    pkg.identifier === selectedPackage?.identifier;
                  const isYearly = isYearlyPackage(pkg);
                  const isLifetime = isLifetimePackage(pkg);
                  const storeTitle =
                    pkg.product.title?.trim() ||
                    getFallbackPackageTitle(pkg, t);
                  const periodLabel = getPackagePeriodLabel(pkg, t);

                  const descriptionParts: string[] = [];
                  if (isYearly && pkg.product.pricePerMonthString) {
                    descriptionParts.push(
                      formatText(t.paywall.monthlyEquivalent, {
                        price: pkg.product.pricePerMonthString,
                      })
                    );
                  }
                  if (pkg.product.description?.trim()) {
                    descriptionParts.push(pkg.product.description.trim());
                  } else if (isLifetime) {
                    descriptionParts.push(t.paywall.descLifetime);
                  } else if (isYearly) {
                    descriptionParts.push(t.paywall.descYearly);
                  } else {
                    descriptionParts.push(t.paywall.descMonthly);
                  }

                  return (
                    <Pressable
                      key={pkg.identifier}
                      onPress={() => {
                        setSelectedIdentifier(pkg.identifier);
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
                            {isSelected ? (
                              <View style={styles.radioInner} />
                            ) : null}
                          </View>
                          <Text style={styles.planTitle}>{storeTitle}</Text>
                          {isYearly ? (
                            <View
                              style={[
                                styles.planBadge,
                                styles.planBadgeRecommended,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.planBadgeText,
                                  styles.planBadgeTextRecommended,
                                ]}
                              >
                                {t.paywall.badgePopular}
                              </Text>
                            </View>
                          ) : isLifetime ? (
                            <View style={styles.planBadge}>
                              <Text style={styles.planBadgeText}>
                                {t.paywall.badgeOneTime}
                              </Text>
                            </View>
                          ) : null}
                          {isYearly && yearlySavingsPercent !== null ? (
                            <View style={styles.savingsBadge}>
                              <Text style={styles.savingsBadgeText}>
                                {formatText(t.paywall.badgeSavings, {
                                  percent: yearlySavingsPercent,
                                })}
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        <View style={styles.priceGroup}>
                          <Text style={styles.planPrice}>
                            {pkg.product.priceString}
                          </Text>
                          {periodLabel ? (
                            <Text style={styles.planPeriod}>{periodLabel}</Text>
                          ) : null}
                        </View>
                      </View>

                      <Text
                        style={[
                          styles.planDescription,
                          isRTL && styles.rtlText,
                        ]}
                      >
                        {descriptionParts.join(' · ')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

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

            {/* Apple App Store Guideline 3.1.2 Mandatory Auto-Renewal Disclosure */}
            <View style={styles.legalDisclosureBox}>
              <Text style={styles.legalDisclosureText}>
                {t.paywall.disclosureText}
              </Text>

              <View style={styles.legalLinksRow}>
                <Pressable
                  onPress={() => {
                    void handleOpenExternalUrl(
                      LEGAL_URLS.termsOfUse,
                      t.paywall.termsLink
                    );
                  }}
                  accessibilityRole="link"
                  style={({ pressed }) => [pressed && styles.pressed]}
                >
                  <Text style={styles.legalLinkText}>
                    {t.paywall.termsLink}
                  </Text>
                </Pressable>

                <Text style={styles.legalSeparator}>•</Text>

                <Pressable
                  onPress={() => {
                    void handleOpenExternalUrl(
                      LEGAL_URLS.privacyPolicy,
                      t.paywall.privacyLink
                    );
                  }}
                  accessibilityRole="link"
                  style={({ pressed }) => [pressed && styles.pressed]}
                >
                  <Text style={styles.legalLinkText}>
                    {t.paywall.privacyLink}
                  </Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={() => {
                void handlePurchase();
              }}
              disabled={isBusy || isLoadingOfferings || !selectedPackage}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.primaryButton,
                (isBusy || isLoadingOfferings || !selectedPackage) &&
                  styles.buttonDisabled,
                pressed &&
                  !isBusy &&
                  !isLoadingOfferings &&
                  selectedPackage &&
                  styles.pressed,
              ]}
            >
              {isPurchasing ? (
                <ActivityIndicator color={COLORS.textOnAccent} />
              ) : (
                <Text style={styles.primaryButtonText} numberOfLines={1}>
                  {selectedPackage
                    ? formatText(t.paywall.buyWithPrice, {
                        price: selectedPackage.product.priceString,
                        period: selectedPeriodLabel
                          ? ` ${selectedPeriodLabel}`
                          : '',
                      })
                    : t.paywall.buyButton}
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => {
                void handleRestore();
              }}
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
                  {t.paywall.restoreButton}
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
    maxHeight: '94%',
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 24,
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
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 18,
  },
  rtlText: {
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  benefitsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    gap: 13,
    marginBottom: 18,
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
  stateBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 26,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 10,
  },
  stateTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 4,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  retryButtonText: {
    color: COLORS.accent,
    fontSize: 13.5,
    fontWeight: '700',
  },
  plansSection: {
    gap: 11,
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
  legalDisclosureBox: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 10,
  },
  legalDisclosureText: {
    color: COLORS.textMuted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
  legalLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  legalLinkText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  legalSeparator: {
    color: COLORS.textMuted,
    fontSize: 11.5,
  },
  footer: {
    paddingTop: 12,
    gap: 8,
  },
  primaryButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 14,
    height: 52,
    paddingHorizontal: 14,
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
    height: 40,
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
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.82,
  },
});

export default PaywallModal;
