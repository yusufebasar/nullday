import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  BillingCycle,
  DEFAULT_CURRENCY,
  POPULAR_TEMPLATES,
  REMIND_DAYS_OPTIONS,
  Subscription,
  SubscriptionTemplate,
} from '../types/subscription';
import { getNextBillingDate } from '../utils/billing';

export interface SubscriptionFormModalProps {
  visible: boolean;
  initialSubscription: Subscription | null;
  onClose: () => void;
  onSave: (subscription: Subscription) => Promise<void> | void;
  onDelete?: (id: string) => Promise<void> | void;
}

const COLORS = {
  background: '#0A0F14',
  surface: '#111922',
  surfaceElevated: '#16222E',
  accent: '#2EF2C5',
  accentSoft: 'rgba(46, 242, 197, 0.12)',
  accentBorder: 'rgba(46, 242, 197, 0.4)',
  danger: '#FB7185',
  dangerSoft: 'rgba(251, 113, 133, 0.14)',
  border: 'rgba(255, 255, 255, 0.08)',
  textPrimary: '#F3F7FA',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  textOnAccent: '#071412',
} as const;

const CURRENCY_OPTIONS = ['₺', '$', '€', '£'] as const;

const BILLING_CYCLE_OPTIONS: readonly { value: BillingCycle; label: string }[] =
  [
    { value: 'weekly', label: 'Haftalık' },
    { value: 'monthly', label: 'Aylık' },
    { value: 'yearly', label: 'Yıllık' },
  ];

const ACCENT_PALETTE = [
  '#2EF2C5',
  '#60A5FA',
  '#F87171',
  '#4ADE80',
  '#FB7185',
  '#818CF8',
  '#FBBF24',
  '#C084FC',
  '#38BDF8',
] as const;

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isValidDateIso(value: string): boolean {
  const trimmed = value.trim();
  const match = ISO_DATE_REGEX.exec(trimmed);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day, 0, 0, 0, 0);

  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

function createSubscriptionId(): string {
  return `sub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const SubscriptionFormModal: React.FC<SubscriptionFormModalProps> = ({
  visible,
  initialSubscription,
  onClose,
  onSave,
  onDelete,
}) => {
  const isEditing = initialSubscription !== null;

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Eğlence');
  const [amountInput, setAmountInput] = useState('');
  const [currency, setCurrency] = useState<string>(DEFAULT_CURRENCY);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [nextBillingDate, setNextBillingDate] = useState<string>(() =>
    getNextBillingDate(getLocalTodayIso(), 'monthly')
  );
  const [remindDaysBefore, setRemindDaysBefore] = useState<number>(3);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [accentColor, setAccentColor] = useState<string>(ACCENT_PALETTE[0]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!visible) {
      return;
    }

    setErrorMessage(null);
    setIsSaving(false);

    if (initialSubscription) {
      setName(initialSubscription.name);
      setCategory(initialSubscription.category);
      setAmountInput(String(initialSubscription.amount));
      setCurrency(initialSubscription.currency || DEFAULT_CURRENCY);
      setBillingCycle(initialSubscription.billingCycle);
      setNextBillingDate(initialSubscription.nextBillingDate.slice(0, 10));
      setRemindDaysBefore(initialSubscription.remindDaysBefore);
      setIsActive(initialSubscription.isActive);
      setAccentColor(initialSubscription.accentColor || ACCENT_PALETTE[0]);
    } else {
      const todayIso = getLocalTodayIso();
      setName('');
      setCategory('Eğlence');
      setAmountInput('');
      setCurrency(DEFAULT_CURRENCY);
      setBillingCycle('monthly');
      setNextBillingDate(getNextBillingDate(todayIso, 'monthly'));
      setRemindDaysBefore(3);
      setIsActive(true);
      setAccentColor(ACCENT_PALETTE[0]);
    }
  }, [visible, initialSubscription]);

  const handleApplyTemplate = (template: SubscriptionTemplate) => {
    setName(template.name);
    setCategory(template.category);
    setAccentColor(template.accentColor);
    setBillingCycle(template.defaultBillingCycle);
    setErrorMessage(null);
  };

  const handleQuickDate = (mode: 'today' | 'nextMonth' | 'nextYear') => {
    const todayIso = getLocalTodayIso();
    if (mode === 'today') {
      setNextBillingDate(todayIso);
    } else if (mode === 'nextMonth') {
      setNextBillingDate(getNextBillingDate(todayIso, 'monthly'));
    } else {
      setNextBillingDate(getNextBillingDate(todayIso, 'yearly'));
    }
    setErrorMessage(null);
  };

  const handleSave = async () => {
    if (isSaving) {
      return;
    }

    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      setErrorMessage('Lütfen bir abonelik adı girin.');
      return;
    }

    const parsedAmount = Number(amountInput.trim().replace(',', '.'));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage('Lütfen sıfırdan büyük geçerli bir tutar girin.');
      return;
    }

    const trimmedDate = nextBillingDate.trim();
    if (!isValidDateIso(trimmedDate)) {
      setErrorMessage('Tarihi YYYY-AA-GG formatında girin (ör. 2026-12-25).');
      return;
    }

    const subscription: Subscription = {
      id: initialSubscription?.id ?? createSubscriptionId(),
      name: trimmedName,
      category: category.trim() || 'Genel',
      amount: parsedAmount,
      currency,
      billingCycle,
      nextBillingDate: trimmedDate,
      remindDaysBefore,
      isActive,
      accentColor,
    };

    setErrorMessage(null);
    setIsSaving(true);
    try {
      await onSave(subscription);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeletePress = () => {
    if (!initialSubscription || !onDelete || isSaving) {
      return;
    }

    Alert.alert(
      'Aboneliği Sil',
      `"${initialSubscription.name}" aboneliğini kalıcı olarak silmek istiyor musun?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => {
            void onDelete(initialSubscription.id);
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>
              {isEditing ? 'Aboneliği Düzenle' : 'Yeni Abonelik Ekle'}
            </Text>
            <Pressable
              onPress={onClose}
              disabled={isSaving}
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
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {!isEditing ? (
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Popüler Servisler</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.templateRow}
                >
                  {POPULAR_TEMPLATES.map((template) => (
                    <Pressable
                      key={template.name}
                      onPress={() => handleApplyTemplate(template)}
                      style={({ pressed }) => [
                        styles.templateChip,
                        name === template.name && styles.templateChipSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.templateDot,
                          { backgroundColor: template.accentColor },
                        ]}
                      />
                      <Text style={styles.templateChipText}>
                        {template.name}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Abonelik Adı</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Örn. Netflix, Spotify, iCloud+"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Kategori</Text>
              <TextInput
                value={category}
                onChangeText={setCategory}
                placeholder="Örn. Eğlence, Müzik, Bulut"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Tutar ve Para Birimi</Text>
              <View style={styles.amountRow}>
                <TextInput
                  value={amountInput}
                  onChangeText={setAmountInput}
                  placeholder="0.00"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="decimal-pad"
                  style={[styles.input, styles.amountInput]}
                />
                <View style={styles.currencyRow}>
                  {CURRENCY_OPTIONS.map((symbol) => {
                    const selected = currency === symbol;
                    return (
                      <Pressable
                        key={symbol}
                        onPress={() => setCurrency(symbol)}
                        style={[
                          styles.currencyChip,
                          selected && styles.chipSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.currencyChipText,
                            selected && styles.chipTextSelected,
                          ]}
                        >
                          {symbol}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Ödeme Döngüsü</Text>
              <View style={styles.segmentedRow}>
                {BILLING_CYCLE_OPTIONS.map((option) => {
                  const selected = billingCycle === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => setBillingCycle(option.value)}
                      style={[
                        styles.segmentButton,
                        selected && styles.chipSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          selected && styles.chipTextSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                Sonraki Ödeme Tarihi (YYYY-AA-GG)
              </Text>
              <TextInput
                value={nextBillingDate}
                onChangeText={setNextBillingDate}
                placeholder="2026-12-31"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
              <View style={styles.quickDateRow}>
                <Pressable
                  onPress={() => handleQuickDate('today')}
                  style={styles.quickDatePill}
                >
                  <Text style={styles.quickDateText}>Bugün</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleQuickDate('nextMonth')}
                  style={styles.quickDatePill}
                >
                  <Text style={styles.quickDateText}>+1 Ay</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleQuickDate('nextYear')}
                  style={styles.quickDatePill}
                >
                  <Text style={styles.quickDateText}>+1 Yıl</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Hatırlatma Zamanı</Text>
              <View style={styles.segmentedRow}>
                {REMIND_DAYS_OPTIONS.map((days) => {
                  const selected = remindDaysBefore === days;
                  return (
                    <Pressable
                      key={days}
                      onPress={() => setRemindDaysBefore(days)}
                      style={[
                        styles.segmentButton,
                        selected && styles.chipSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          selected && styles.chipTextSelected,
                        ]}
                      >
                        {days} gün önce
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Kart Vurgu Rengi</Text>
              <View style={styles.colorRow}>
                {ACCENT_PALETTE.map((hex) => {
                  const selected = accentColor === hex;
                  return (
                    <Pressable
                      key={hex}
                      onPress={() => setAccentColor(hex)}
                      style={[
                        styles.colorSwatch,
                        { backgroundColor: hex },
                        selected && styles.colorSwatchSelected,
                      ]}
                    />
                  );
                })}
              </View>
            </View>

            {isEditing ? (
              <View style={styles.switchRow}>
                <View>
                  <Text style={styles.switchTitle}>Abonelik Aktif</Text>
                  <Text style={styles.switchSubtitle}>
                    Pasif abonelikler aylık toplamdan ve hatırlatıcılardan
                    çıkarılır.
                  </Text>
                </View>
                <Switch
                  value={isActive}
                  onValueChange={setIsActive}
                  trackColor={{ false: '#233140', true: COLORS.accentSoft }}
                  thumbColor={isActive ? COLORS.accent : '#94A3B8'}
                />
              </View>
            ) : null}

            {errorMessage ? (
              <Text style={styles.errorText}>{errorMessage}</Text>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={handleSave}
              disabled={isSaving}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.saveButton,
                isSaving && styles.disabled,
                pressed && !isSaving && styles.pressed,
              ]}
            >
              <Text style={styles.saveButtonText}>
                {isEditing ? 'Değişiklikleri Kaydet' : 'Aboneliği Kaydet'}
              </Text>
            </Pressable>

            {isEditing && onDelete ? (
              <Pressable
                onPress={handleDeletePress}
                disabled={isSaving}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.deleteButton,
                  pressed && !isSaving && styles.pressed,
                ]}
              >
                <Text style={styles.deleteButtonText}>Aboneliği Sil</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 6, 10, 0.82)',
    justifyContent: 'flex-end',
  },
  sheet: {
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerTitle: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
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
  scrollContent: {
    paddingBottom: 12,
    gap: 16,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  templateRow: {
    gap: 8,
    paddingVertical: 2,
  },
  templateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.surface,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  templateChipSelected: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentSoft,
  },
  templateDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  templateChipText: {
    color: COLORS.textPrimary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  input: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.textPrimary,
    fontSize: 15,
    paddingHorizontal: 14,
    height: 48,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  amountInput: {
    flex: 1,
  },
  currencyRow: {
    flexDirection: 'row',
    gap: 6,
  },
  currencyChip: {
    width: 40,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencyChipText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '700',
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentButton: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipSelected: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accent,
  },
  chipTextSelected: {
    color: COLORS.accent,
    fontWeight: '700',
  },
  quickDateRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickDatePill: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  quickDateText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorSwatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorSwatchSelected: {
    borderColor: COLORS.textPrimary,
    transform: [{ scale: 1.12 }],
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  switchTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  switchSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
    maxWidth: 230,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  footer: {
    paddingTop: 12,
    gap: 10,
  },
  saveButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 14,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    color: COLORS.textOnAccent,
    fontSize: 15.5,
    fontWeight: '800',
  },
  deleteButton: {
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 14,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButtonText: {
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.82,
  },
});

export default SubscriptionFormModal;
