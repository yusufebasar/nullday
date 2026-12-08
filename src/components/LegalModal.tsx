import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export type LegalTab = 'privacy' | 'kvkk';

export interface LegalModalProps {
  visible: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}

interface LegalSection {
  title: string;
  body: string;
  bullets?: readonly string[];
}

const LAST_UPDATED_LABEL = '8 Aralık 2026';

const PRIVACY_SECTIONS: readonly LegalSection[] = [
  {
    title: '1. Sıfır Sunucu & Cihaz İçi Veri Saklama',
    body: 'Nullday, gizlilik odaklı ve sıfır sunuculu (local-first) bir mimariyle tasarlanmıştır. Uygulama içerisine girdiğiniz tüm abonelik bilgileri yalnızca kendi cihazınızda (AsyncStorage) yerel olarak saklanır.',
    bullets: [
      'Abonelik adları, tutarlar, para birimleri, ödeme döngüleri, kategoriler ve hatırlatıcı tercihleriniz geliştiriciye ait hiçbir harici sunucuya gönderilmez.',
      'Verileriniz üçüncü kişilere satılmaz, kiralanmaz ve reklam veya kullanıcı takip (tracking) ağlarıyla paylaşılmaz.',
      'Hesap oluşturma, oturum açma veya bulut senkronizasyonu zorunlu tutulmaz.',
    ],
  },
  {
    title: '2. Yerel Bildirimler (Expo Notifications)',
    body: 'Yenileme tarihlerinden 1, 3 veya 7 gün önce sizi uyarmak amacıyla yalnızca cihaz üzerinde çalışan yerel bildirimler (expo-notifications) planlanır.',
    bullets: [
      'Bildirim zamanlamaları tamamen cihaz içinde hesaplanır; uzak bir bildirim sunucusuna abonelik detaylarınız iletilmez.',
      'Bildirim iznini dilediğiniz zaman cihazınızın sistem ayarlarından açabilir veya kapatabilirsiniz.',
    ],
  },
  {
    title: '3. Uygulama İçi Satın Almalar ve Geri Yükleme',
    body: 'Nullday Pro yükseltmeleri, abonelik yönetimi ve satın alma geri yükleme (Restore Purchases) işlemleri doğrudan Apple App Store / StoreKit (ve desteklenen platformlarda Google Play Billing) altyapısı üzerinden yürütülür.',
    bullets: [
      'Kredi kartı, fatura adresi ve ödeme kimlik doğrulama bilgileriniz geliştirici tarafından toplanmaz, görülmez ve saklanmaz.',
      'Yalnızca aktif Pro yetkisi durumu cihaz içi deneyimi açmak amacıyla yerel olarak tutulur.',
    ],
  },
  {
    title: '4. Verilerin Silinmesi ve Kontrol',
    body: 'Tüm verileriniz doğrudan kendi cihazınızda bulunduğu için tam kontrol sizdedir. Ayarlar > Tüm Verileri Sıfırla seçeneğini kullanarak veya uygulamayı cihazınızdan kaldırarak kayıtlı tüm abonelikleri ve planlanmış bildirimleri kalıcı olarak silebilirsiniz.',
  },
  {
    title: '5. İletişim ve Sorumluluk Notu',
    body: 'Nullday kişisel bütçe ve abonelik takibine yardımcı bir bilgilendirme aracıdır; banka, kart veya abonelik sağlayıcılarıyla otomatik iptal ya da tahsilat işlemi gerçekleştirmez. Gizlilikle ilgili sorularınız için: destek@nullday.app',
  },
];

const KVKK_SECTIONS: readonly LegalSection[] = [
  {
    title: '1. Aydınlatma Metni ve Mimari Kapsamı',
    body: '6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında, Nullday uygulamasının veri işleme yaklaşımı hakkında sizi şeffaf biçimde bilgilendirmek isteriz. Nullday sunucusuz (local-first) çalıştığından abonelik kayıtlarınız geliştirici sunucularında toplanmaz ve işlenmez.',
  },
  {
    title: '2. Cihaz İçi İşlenen Veriler ve Amaçları',
    body: 'Uygulamayı kullanırken kendi rızanızla girdiğiniz abonelik adı, kategori, tutar, ödeme periyodu, sonraki fatura tarihi ve hatırlatma tercihi bilgileri yalnızca cihazınız içinde (AsyncStorage) şu amaçlarla tutulur:',
    bullets: [
      'Aylık harcama özeti, yıllık projeksiyon ve yaklaşan ödeme listesinin oluşturulması,',
      'expo-notifications aracılığıyla cihaz içi yenileme hatırlatmalarının planlanması,',
      'Ücretsiz abonelik kotasının ve Pro erişim durumunun cihazda yönetilmesi.',
    ],
  },
  {
    title: '3. Kişisel Verilerin Aktarımı',
    body: 'Uygulamaya kaydettiğiniz abonelik ve fatura verileri yurt içinde veya yurt dışında herhangi bir harici sunucuya, veri aracısına veya reklam ağına aktarılmaz. Nullday Pro satın alma ve geri yükleme (Restore Purchases) adımları sırasında gerçekleştirilen ödeme işlemleri ilgili mağaza sağlayıcısı (Apple App Store / StoreKit) tarafından kendi gizlilik ve güvenlik politikaları çerçevesinde işlenir.',
  },
  {
    title: '4. KVKK Madde 11 Kapsamındaki Haklarınız ve İmha',
    body: 'Verileriniz cihazınız dışında depolanmadığı için tüm kayıtları dilediğiniz an görüntüleyebilir, düzenleyebilir veya Ayarlar > Tüm Verileri Sıfırla adımıyla anında kalıcı olarak imha edebilirsiniz. KVKK kapsamındaki bilgi talepleriniz ve bildirimleriniz için destek@nullday.app adresi üzerinden bizimle iletişime geçebilirsiniz.',
  },
  {
    title: '5. Sorumluluk Sınırı',
    body: 'Uygulamada gösterilen yenileme tarihleri ve tutar hesaplamaları kullanıcının girdiği bilgilere dayanır. Ödeme veya abonelik iptal süreçlerinin takibi ve nihai kontrolü kullanıcının sorumluluğundadır.',
  },
];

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
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (visible) {
      setActiveTab(initialTab);
    }
  }, [visible, initialTab]);

  const sections =
    activeTab === 'privacy' ? PRIVACY_SECTIONS : KVKK_SECTIONS;

  const heading =
    activeTab === 'privacy'
      ? 'Gizlilik Politikası (Privacy Policy)'
      : 'KVKK Aydınlatma Metni';

  const summary =
    activeTab === 'privacy'
      ? 'Nullday verilerinizi yalnızca cihazınızda saklar; sıfır sunucu, sıfır takip.'
      : '6698 sayılı KVKK kapsamında cihaz içi veri saklama ve gizlilik bilgilendirmesi.';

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
              <Text style={styles.badgeText}>GİZLİLİK &amp; YASAL</Text>
            </View>
            <Pressable
              onPress={onClose}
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
                style={[
                  styles.tabButtonText,
                  activeTab === 'privacy' && styles.tabButtonTextActive,
                ]}
              >
                Gizlilik Politikası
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
                style={[
                  styles.tabButtonText,
                  activeTab === 'kvkk' && styles.tabButtonTextActive,
                ]}
              >
                KVKK Aydınlatma
              </Text>
            </Pressable>
          </View>

          {/* Scrollable Legal Content */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <Text style={styles.title}>{heading}</Text>
            <Text style={styles.subtitle}>{summary}</Text>

            <View style={styles.metaRow}>
              <Text style={styles.metaText}>
                Son güncelleme: {LAST_UPDATED_LABEL}
              </Text>
            </View>

            <View style={styles.sectionsWrap}>
              {sections.map((section) => (
                <View key={section.title} style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>{section.title}</Text>
                  <Text style={styles.sectionBody}>{section.body}</Text>

                  {section.bullets ? (
                    <View style={styles.bulletList}>
                      {section.bullets.map((bullet) => (
                        <View key={bullet} style={styles.bulletRow}>
                          <Text style={styles.bulletDot}>•</Text>
                          <Text style={styles.bulletText}>{bullet}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ))}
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
              <Text style={styles.doneButtonText}>Anladım</Text>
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
