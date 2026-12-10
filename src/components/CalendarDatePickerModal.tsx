import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '../i18n/I18nContext';
import { getNextBillingDate } from '../utils/billing';

export interface CalendarDatePickerModalProps {
  visible: boolean;
  value: string;
  onSelectDate: (isoDate: string) => void;
  onClose: () => void;
}

const COLORS = {
  background: '#0A0F14',
  surface: '#111922',
  surfaceElevated: '#16222E',
  accent: '#2EF2C5',
  accentSoft: 'rgba(46, 242, 197, 0.14)',
  accentBorder: 'rgba(46, 242, 197, 0.45)',
  border: 'rgba(255, 255, 255, 0.08)',
  textPrimary: '#F3F7FA',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  textOnAccent: '#071412',
} as const;

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function formatLocalIsoDate(
  year: number,
  monthIndex: number,
  day: number
): string {
  const y = String(year).padStart(4, '0');
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalTodayParts(): {
  year: number;
  monthIndex: number;
  day: number;
  iso: string;
} {
  const now = new Date();
  const year = now.getFullYear();
  const monthIndex = now.getMonth();
  const day = now.getDate();
  return {
    year,
    monthIndex,
    day,
    iso: formatLocalIsoDate(year, monthIndex, day),
  };
}

function parseIsoParts(
  iso: string
): { year: number; monthIndex: number; day: number } | null {
  const match = ISO_DATE_REGEX.exec(iso.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(year, monthIndex, day, 0, 0, 0, 0);

  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== monthIndex ||
    parsed.getDate() !== day
  ) {
    return null;
  }

  return { year, monthIndex, day };
}

interface CalendarCell {
  key: string;
  day: number | null;
  iso: string | null;
}

function buildMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstDayOfWeekMonFirst =
    (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: CalendarCell[] = [];

  for (let i = 0; i < firstDayOfWeekMonFirst; i += 1) {
    cells.push({ key: `pad-start-${i}`, day: null, iso: null });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = formatLocalIsoDate(year, monthIndex, day);
    cells.push({ key: iso, day, iso });
  }

  const trailingCount = (7 - (cells.length % 7)) % 7;
  for (let i = 0; i < trailingCount; i += 1) {
    cells.push({ key: `pad-end-${i}`, day: null, iso: null });
  }

  return cells;
}

export const CalendarDatePickerModal: React.FC<
  CalendarDatePickerModalProps
> = ({ visible, value, onSelectDate, onClose }) => {
  const { t, language } = useI18n();
  const today = useMemo(() => getLocalTodayParts(), [visible]);
  const initialParts = parseIsoParts(value) ?? today;

  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonthIndex, setViewMonthIndex] = useState(initialParts.monthIndex);

  useEffect(() => {
    if (!visible) {
      return;
    }
    const parsed = parseIsoParts(value) ?? getLocalTodayParts();
    setViewYear(parsed.year);
    setViewMonthIndex(parsed.monthIndex);
  }, [visible, value]);

  const calendarCells = useMemo(
    () => buildMonthGrid(viewYear, viewMonthIndex),
    [viewYear, viewMonthIndex]
  );

  const shiftMonth = (delta: number) => {
    const nextTotal = viewYear * 12 + viewMonthIndex + delta;
    setViewYear(Math.floor(nextTotal / 12));
    setViewMonthIndex(((nextTotal % 12) + 12) % 12);
  };

  const shiftYear = (delta: number) => {
    setViewYear((prev) => prev + delta);
  };

  const handlePickDay = (iso: string) => {
    onSelectDate(iso);
    onClose();
  };

  const handleQuickPick = (
    preset: 'today' | 'nextWeek' | 'nextMonth' | 'nextYear'
  ) => {
    const todayIso = getLocalTodayParts().iso;
    let nextIso = todayIso;
    if (preset === 'nextWeek') {
      nextIso = getNextBillingDate(todayIso, 'weekly');
    } else if (preset === 'nextMonth') {
      nextIso = getNextBillingDate(todayIso, 'monthly');
    } else if (preset === 'nextYear') {
      nextIso = getNextBillingDate(todayIso, 'yearly');
    }
    onSelectDate(nextIso);
    onClose();
  };

  if (!visible) {
    return null;
  }

  const monthName = t.calendar.months[viewMonthIndex];
  const monthYearHeading =
    language === 'ja' || language === 'zh'
      ? `${viewYear}年 ${monthName}`
      : language === 'ko'
        ? `${viewYear}년 ${monthName}`
        : `${monthName} ${viewYear}`;

  return (
    <View style={styles.backdrop}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityLabel={t.calendar.closeBackdropAccessibility}
      />

      <View style={styles.card}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.title}>{t.calendar.title}</Text>
            <Text style={styles.selectedPreview}>{value || today.iso}</Text>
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

        {/* Month & Year Navigation */}
        <View style={styles.navRow}>
          <View style={styles.navButtonsGroup}>
            <Pressable
              onPress={() => shiftYear(-1)}
              accessibilityRole="button"
              accessibilityLabel={t.calendar.prevYear}
              style={({ pressed }) => [
                styles.navButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.navButtonText}>«</Text>
            </Pressable>
            <Pressable
              onPress={() => shiftMonth(-1)}
              accessibilityRole="button"
              accessibilityLabel={t.calendar.prevMonth}
              style={({ pressed }) => [
                styles.navButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.navButtonText}>‹</Text>
            </Pressable>
          </View>

          <Text style={styles.monthYearLabel} numberOfLines={1}>
            {monthYearHeading}
          </Text>

          <View style={styles.navButtonsGroup}>
            <Pressable
              onPress={() => shiftMonth(1)}
              accessibilityRole="button"
              accessibilityLabel={t.calendar.nextMonth}
              style={({ pressed }) => [
                styles.navButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.navButtonText}>›</Text>
            </Pressable>
            <Pressable
              onPress={() => shiftYear(1)}
              accessibilityRole="button"
              accessibilityLabel={t.calendar.nextYear}
              style={({ pressed }) => [
                styles.navButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.navButtonText}>»</Text>
            </Pressable>
          </View>
        </View>

        {/* Weekday Labels */}
        <View style={styles.weekdayRow}>
          {t.calendar.weekdaysShort.map((dayName) => (
            <Text key={dayName} style={styles.weekdayLabel} numberOfLines={1}>
              {dayName}
            </Text>
          ))}
        </View>

        {/* Calendar Grid */}
        <View style={styles.grid}>
          {calendarCells.map((cell) => {
            if (cell.day === null || cell.iso === null) {
              return <View key={cell.key} style={styles.dayCellSlot} />;
            }

            const isSelected = cell.iso === value;
            const isToday = cell.iso === today.iso;

            return (
              <View key={cell.key} style={styles.dayCellSlot}>
                <Pressable
                  onPress={() => handlePickDay(cell.iso!)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={cell.iso}
                  style={({ pressed }) => [
                    styles.dayCircle,
                    isToday && !isSelected && styles.dayCircleToday,
                    isSelected && styles.dayCircleSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      isToday && !isSelected && styles.dayTextToday,
                      isSelected && styles.dayTextSelected,
                    ]}
                  >
                    {cell.day}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>

        {/* Quick Pick Presets */}
        <View style={styles.quickRow}>
          <Pressable
            onPress={() => handleQuickPick('today')}
            style={({ pressed }) => [
              styles.quickPill,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.quickPillText} numberOfLines={1}>
              {t.form.quickToday}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => handleQuickPick('nextWeek')}
            style={({ pressed }) => [
              styles.quickPill,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.quickPillText} numberOfLines={1}>
              {t.form.quickNextWeek}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => handleQuickPick('nextMonth')}
            style={({ pressed }) => [
              styles.quickPill,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.quickPillText} numberOfLines={1}>
              {t.form.quickNextMonth}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => handleQuickPick('nextYear')}
            style={({ pressed }) => [
              styles.quickPill,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.quickPillText} numberOfLines={1}>
              {t.form.quickNextYear}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(3, 6, 10, 0.84)',
    justifyContent: 'center',
    paddingHorizontal: 18,
    zIndex: 20,
    elevation: 20,
  },
  card: {
    backgroundColor: COLORS.background,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTitleWrap: {
    flex: 1,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  selectedPreview: {
    color: COLORS.accent,
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 2,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 6,
    gap: 6,
  },
  navButtonsGroup: {
    flexDirection: 'row',
    gap: 4,
  },
  navButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navButtonText: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 20,
  },
  monthYearLabel: {
    flex: 1,
    textAlign: 'center',
    color: COLORS.textPrimary,
    fontSize: 14.5,
    fontWeight: '700',
  },
  weekdayRow: {
    flexDirection: 'row',
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellSlot: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  dayCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleToday: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  dayCircleSelected: {
    backgroundColor: COLORS.accent,
  },
  dayText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  dayTextToday: {
    color: COLORS.accent,
    fontWeight: '700',
  },
  dayTextSelected: {
    color: COLORS.textOnAccent,
    fontWeight: '800',
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  quickPill: {
    flex: 1,
    minWidth: 68,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickPillText: {
    color: COLORS.accent,
    fontSize: 11.5,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
});

export default CalendarDatePickerModal;
