import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { LEGAL_URLS, SUPPORT_EMAIL } from '../config/legal';
import { useI18n } from '../i18n/I18nContext';

export type LegalTab = 'privacy' | 'kvkk';

export interface LegalModalProps {
  visible: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}

const COLORS = {
  background: '#0A0F14',
  surface: '#111922',
  surfaceElevated: '#16222E',
  accent: '#2EF2C5',
  accentSoft: 'rgba(46, 242, 197, 0.12)',
  accentBorder: 'rgba(46, 242, 197, 0.4)',
  border: 'rgba(255, 255, 255, 0.08)',
  textPrimary: '#F3F7FA',
  textSecondary: '#B8C4D0',
  textMuted: '#7C8B9B',
} as const;

export const LegalModal: React.FC<LegalModalProps> = ({
  visible,
  initialTab = 'privacy',
  onClose,
}) => {
  const { t, formatText, isRTL } = useI18n();
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (visible) {
      setActiveTab(initialTab);
    }
  }, [visible, initialTab]);

  const sections =
    activeTab === 'privacy'
      ? t.legal.privacySections
      : t.legal.kvkkSections;

  const heading =
    activeTab === 'privacy' ? t.legal.privacyHeading : t.legal.kvkkHeading;

  const summary =
    activeTab === 'privacy' ? t.legal.privacySummary : t.legal.kvkkSummary;

  const handleOpenUrl = async (url: string, label: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        t.paywall.linkErrorTitle,
        formatText(t.paywall.linkErrorGeneric, { label })
      );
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
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{t.legal.badge}</Text>
            </View>
            <Pressable
              onPress={onClose}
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

          {/* Segmented Tab Switcher */}
          <View style={styles.tabRow}>
            <Pressable
              onPress={() => setActiveTab('privacy')}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'privacy' }}
              style={[
                styles.tabButton,
                activeTab === 'privacy' && styles.tabButtonActive,
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.tabButtonText,
                  activeTab === 'privacy' && styles.tabButtonTextActive,
                ]}
              >
                {t.legal.privacyTab}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveTab('kvkk')}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'kvkk' }}
              style={[
                styles.tabButton,
                activeTab === 'kvkk' && styles.tabButtonActive,
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.tabButtonText,
                  activeTab === 'kvkk' && styles.tabButtonTextActive,
                ]}
              >
                {t.legal.kvkkTab}
              </Text>
            </Pressable>
          </View>

          {/* Scrollable Legal Content */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <Text style={[styles.title, isRTL && styles.rtlText]}>
              {heading}
            </Text>
            <Text style={[styles.subtitle, isRTL && styles.rtlText]}>
              {summary}
            </Text>

            <View style={styles.metaRow}>
              <Text style={styles.metaText}>
                {formatText(t.legal.lastUpdatedLabel, {
                  date: t.legal.lastUpdatedDate,
                })}
              </Text>
            </View>

            <View style={styles.sectionsWrap}>
              {sections.map((section) => (
                <View key={section.title} style={styles.sectionCard}>
                  <Text
                    style={[styles.sectionTitle, isRTL && styles.rtlText]}
                  >
                    {section.title}
                  </Text>
                  <Text style={[styles.sectionBody, isRTL && styles.rtlText]}>
                    {formatText(section.body, { email: SUPPORT_EMAIL })}
                  </Text>

                  {section.bullets ? (
                    <View style={styles.bulletList}>
                      {section.bullets.map((bullet) => (
                        <View key={bullet} style={styles.bulletRow}>
                          <Text style={styles.bulletDot}>•</Text>
                          <Text
                            style={[
                              styles.bulletText,
                              isRTL && styles.rtlText,
                            ]}
                          >
                            {bullet}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ))}
            </View>

            <View style={styles.externalLinksRow}>
              <Pressable
                onPress={() => {
                  void handleOpenUrl(
                    LEGAL_URLS.privacyPolicy,
                    t.legal.webPrivacyLink
                  );
                }}
                accessibilityRole="link"
                style={({ pressed }) => [pressed && styles.pressed]}
              >
                <Text style={styles.externalLinkText}>
                  {t.legal.webPrivacyLink}
                </Text>
              </Pressable>

              <Text style={styles.externalSeparator}>•</Text>

              <Pressable
                onPress={() => {
                  void handleOpenUrl(
                    LEGAL_URLS.termsOfUse,
                    t.legal.termsLink
                  );
                }}
                accessibilityRole="link"
                style={({ pressed }) => [pressed && styles.pressed]}
              >
                <Text style={styles.externalLinkText}>{t.legal.termsLink}</Text>
              </Pressable>
            </View>
          </ScrollView>

          {/* Footer Close CTA */}
          <View style={styles.footer}>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.doneButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.doneButtonText}>
                {t.legal.acknowledgeButton}
              </Text>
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
    backgroundColor: 'rgba(3, 6, 10, 0.84)',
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
    paddingBottom: 26,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  badge: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  badgeText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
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
    fontSize: 14,
    fontWeight: '700',
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 6,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonActive: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  tabButtonText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  tabButtonTextActive: {
    color: COLORS.accent,
    fontWeight: '700',
  },
  scrollContent: {
    paddingBottom: 16,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 12,
  },
  rtlText: {
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  metaRow: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 16,
  },
  metaText: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  sectionsWrap: {
    gap: 12,
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    gap: 8,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: 14.5,
    fontWeight: '700',
  },
  sectionBody: {
    color: COLORS.textSecondary,
    fontSize: 13.5,
    lineHeight: 20.5,
  },
  bulletList: {
    gap: 6,
    marginTop: 2,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletDot: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 20,
  },
  bulletText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19.5,
  },
  externalLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 18,
  },
  externalLinkText: {
    color: COLORS.accent,
    fontSize: 12.5,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  externalSeparator: {
    color: COLORS.textMuted,
    fontSize: 12.5,
  },
  footer: {
    paddingTop: 12,
  },
  doneButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 14,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneButtonText: {
    color: '#071412',
    fontSize: 15,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.82,
  },
});

export default LegalModal;
