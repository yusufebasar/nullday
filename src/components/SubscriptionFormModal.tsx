import React, { useEffect, useState } from 'react';
import {
  Alert,
  Keyboard,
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

import { useI18n } from '../i18n/I18nContext';
import {
  BillingCycle,
  POPULAR_TEMPLATES,
  REMIND_DAYS_OPTIONS,
  Subscription,
  SubscriptionTemplate,
} from '../types/subscription';
import { getNextBillingDate } from '../utils/billing';
import {
  getDefaultCurrencySymbol,
  SUPPORTED_CURRENCIES,
} from '../utils/currency';
import { CalendarDatePickerModal } from './CalendarDatePickerModal';

export interface SubscriptionFormModalProps {
  visible: boolean;
  initialSubscription: Subscription | null;
  defaultCurrency?: string;
  onDefaultCurrencyChange?: (currency: string) => void;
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
  defaultCurrency,
  onDefaultCurrencyChange,
  onClose,
  onSave,
  onDelete,
}) => {
  const { t, formatText, formatDate, isRTL } = useI18n();
  const isEditing = initialSubscription !== null;
  const resolvedDefaultCurrency = defaultCurrency || getDefaultCurrencySymbol();

  const [name, setName] = useState('');
  const [category, setCategory] = useState(t.categories.entertainment);
  const [amountInput, setAmountInput] = useState('');
  const [currency, setCurrency] = useState<string>(resolvedDefaultCurrency);
  const [didSelectCurrency, setDidSelectCurrency] = useState(false);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [nextBillingDate, setNextBillingDate] = useState<string>(() =>
    getNextBillingDate(getLocalTodayIso(), 'monthly')
  );
  const [remindDaysBefore, setRemindDaysBefore] = useState<number>(3);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [accentColor, setAccentColor] = useState<string>(ACCENT_PALETTE[0]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);

  const billingCycleOptions: readonly { value: BillingCycle; label: string }[] =
    [
      { value: 'weekly', label: t.cycles.weekly },
      { value: 'monthly', label: t.cycles.monthly },
      { value: 'yearly', label: t.cycles.yearly },
    ];

  useEffect(() => {
    if (!visible) {
      return;
    }

    setErrorMessage(null);
    setIsSaving(false);
    setIsDatePickerVisible(false);
    setDidSelectCurrency(false);

    if (initialSubscription) {
      const candidateDate = initialSubscription.nextBillingDate.slice(0, 10);
      const formattedInitialDate = isValidDateIso(candidateDate)
        ? candidateDate
        : getNextBillingDate(
            getLocalTodayIso(),
            initialSubscription.billingCycle
          );
      setName(initialSubscription.name);
      setCategory(initialSubscription.category);
      setAmountInput(String(initialSubscription.amount));
      setCurrency(initialSubscription.currency || resolvedDefaultCurrency);
      setBillingCycle(initialSubscription.billingCycle);
      setNextBillingDate(formattedInitialDate);
      setRemindDaysBefore(initialSubscription.remindDaysBefore);
      setIsActive(initialSubscription.isActive);
      setAccentColor(initialSubscription.accentColor || ACCENT_PALETTE[0]);
    } else {
      const todayIso = getLocalTodayIso();
      const defaultNextDate = getNextBillingDate(todayIso, 'monthly');
      setName('');
      setCategory(t.categories.entertainment);
      setAmountInput('');
      setCurrency(resolvedDefaultCurrency);
      setBillingCycle('monthly');
      setNextBillingDate(defaultNextDate);
      setRemindDaysBefore(3);
      setIsActive(true);
      setAccentColor(ACCENT_PALETTE[0]);
    }
  }, [
    visible,
    initialSubscription,
    resolvedDefaultCurrency,
    t.categories.entertainment,
  ]);

  const handleApplyTemplate = (template: SubscriptionTemplate) => {
    setName(template.name);
    setCategory(t.categories[template.categoryKey]);
    setAccentColor(template.accentColor);
    setBillingCycle(template.defaultBillingCycle);
    setErrorMessage(null);
  };

  const handleOpenDatePicker = () => {
    Keyboard.dismiss();
    setIsDatePickerVisible(true);
  };

  const handleSelectDate = (isoDate: string) => {
    setNextBillingDate(isoDate);
    if (errorMessage) {
      setErrorMessage(null);
    }
  };

  const handleQuickDate = (mode: 'today' | 'nextMonth' | 'nextYear') => {
    const todayIso = getLocalTodayIso();
    const resolvedDate =
      mode === 'today'
        ? todayIso
        : mode === 'nextMonth'
          ? getNextBillingDate(todayIso, 'monthly')
          : getNextBillingDate(todayIso, 'yearly');

    setNextBillingDate(resolvedDate);
    setErrorMessage(null);
  };

  const handleSave = async () => {
    if (isSaving) {
      return;
    }

    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      setErrorMessage(t.form.errorNameRequired);
      return;
    }

    const parsedAmount = Number(amountInput.trim().replace(',', '.'));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage(t.form.errorAmountInvalid);
      return;
    }

    const trimmedDate = nextBillingDate.trim();
    if (!isValidDateIso(trimmedDate)) {
      setErrorMessage(t.form.errorDateInvalid);
      return;
    }

    const subscription: Subscription = {
      id: initialSubscription?.id ?? createSubscriptionId(),
      name: trimmedName,
      category: category.trim() || t.common.general,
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
      if (didSelectCurrency) {
        onDefaultCurrencyChange?.(currency);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeletePress = () => {
    if (!initialSubscription || !onDelete || isSaving) {
      return;
    }

    Alert.alert(
      t.form.deleteConfirmTitle,
      formatText(t.form.deleteConfirmMessage, {
        name: initialSubscription.name,
      }),
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.common.delete,
          style: 'destructive',
          onPress: () => {
            void onDelete(initialSubscription.id);
          },
        },
      ]
    );
  };

  const readableDate = isValidDateIso(nextBillingDate)
    ? formatDate(nextBillingDate)
    : null;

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
            <Text style={[styles.headerTitle, isRTL && styles.rtlText]}>
              {isEditing ? t.form.editTitle : t.form.addTitle}
            </Text>
            <Pressable
              onPress={onClose}
              disabled={isSaving}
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
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {!isEditing ? (
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
                  {t.form.popularServices}
                </Text>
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
              <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
                {t.form.nameLabel}
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={t.form.namePlaceholder}
                placeholderTextColor={COLORS.textMuted}
                style={[styles.input, isRTL && styles.rtlText]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
                {t.form.categoryLabel}
              </Text>
              <TextInput
                value={category}
                onChangeText={setCategory}
                placeholder={t.form.categoryPlaceholder}
                placeholderTextColor={COLORS.textMuted}
                style={[styles.input, isRTL && styles.rtlText]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
                {t.form.amountLabel}
              </Text>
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
                  {SUPPORTED_CURRENCIES.map((option) => {
                    const selected = currency === option.symbol;
                    return (
                      <Pressable
                        key={option.code}
                        onPress={() => {
                          setCurrency(option.symbol);
                          setDidSelectCurrency(true);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={option.code}
                        accessibilityState={{ selected }}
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
                          {option.symbol}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
                {t.form.billingCycleLabel}
              </Text>
              <View style={styles.segmentedRow}>
                {billingCycleOptions.map((option) => {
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
                        numberOfLines={1}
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
              <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
                {t.form.nextBillingDateLabel}
              </Text>
              <Pressable
                onPress={handleOpenDatePicker}
                accessibilityRole="button"
                accessibilityLabel={t.form.openCalendarAccessibility}
                style={({ pressed }) => [
                  styles.dateTrigger,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.dateTriggerLeft}>
                  <Text style={styles.dateIsoText}>{nextBillingDate}</Text>
                  {readableDate ? (
                    <Text style={styles.dateReadableText} numberOfLines={1}>
                      {readableDate}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.calendarBadge}>
                  <Text style={styles.calendarBadgeText} numberOfLines={1}>
                    {t.form.calendarBadge}
                  </Text>
                </View>
              </Pressable>
              <View style={styles.quickDateRow}>
                <Pressable
                  onPress={() => handleQuickDate('today')}
                  style={styles.quickDatePill}
                >
                  <Text style={styles.quickDateText}>{t.form.quickToday}</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleQuickDate('nextMonth')}
                  style={styles.quickDatePill}
                >
                  <Text style={styles.quickDateText}>
                    {t.form.quickNextMonth}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => handleQuickDate('nextYear')}
                  style={styles.quickDatePill}
                >
                  <Text style={styles.quickDateText}>
                    {t.form.quickNextYear}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
                {t.form.remindLabel}
              </Text>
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
                        numberOfLines={1}
                        style={[
                          styles.segmentText,
                          selected && styles.chipTextSelected,
                        ]}
                      >
                        {formatText(t.form.remindDaysBefore, { days })}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
                {t.form.accentColorLabel}
              </Text>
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
                <View style={styles.switchTextBlock}>
                  <Text style={[styles.switchTitle, isRTL && styles.rtlText]}>
                    {t.form.activeSwitchTitle}
                  </Text>
                  <Text
                    style={[styles.switchSubtitle, isRTL && styles.rtlText]}
                  >
                    {t.form.activeSwitchSubtitle}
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
              onPress={() => {
                void handleSave();
              }}
              disabled={isSaving}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.saveButton,
                isSaving && styles.disabled,
                pressed && !isSaving && styles.pressed,
              ]}
            >
              <Text style={styles.saveButtonText}>
                {isEditing ? t.form.saveChanges : t.form.saveNew}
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
                <Text style={styles.deleteButtonText}>
                  {t.form.deleteButton}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>

      <CalendarDatePickerModal
        visible={isDatePickerVisible}
        value={nextBillingDate}
        onSelectDate={handleSelectDate}
        onClose={() => setIsDatePickerVisible(false)}
      />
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
    gap: 12,
    marginBottom: 16,
  },
  headerTitle: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  rtlText: {
    writingDirection: 'rtl',
    textAlign: 'right',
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
  dateTrigger: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  dateTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    flex: 1,
  },
  dateIsoText: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  dateReadableText: {
    color: COLORS.textMuted,
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  calendarBadge: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  calendarBadgeText: {
    color: COLORS.accent,
    fontSize: 11.5,
    fontWeight: '700',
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
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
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
    flexWrap: 'wrap',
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
  switchTextBlock: {
    flex: 1,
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
