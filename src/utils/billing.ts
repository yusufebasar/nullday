import { getCurrentLanguage, getIntlLocale } from '../i18n';
import { BillingCycle } from '../types/subscription';
import { getDefaultCurrencySymbol } from './currency';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parses an ISO 8601 date string (YYYY-MM-DD or full ISO timestamp) into a Date
 * pinned to local midnight (00:00:00.000) to prevent timezone day-boundary drift.
 */
function parseDateToLocalMidnight(dateIso: string): Date {
  const trimmed = dateIso.trim();
  const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed);

  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const parsed = new Date(year, month - 1, day, 0, 0, 0, 0);

    if (
      parsed.getFullYear() !== year ||
      parsed.getMonth() !== month - 1 ||
      parsed.getDate() !== day
    ) {
      throw new Error(`Invalid ISO date string: "${dateIso}"`);
    }

    return parsed;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid ISO date string: "${dateIso}"`);
  }

  parsed.setHours(0, 0, 0, 0);
  return parsed;
}

/**
 * Formats a local Date instance as YYYY-MM-DD without UTC conversion shift.
 */
function formatLocalDateIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Advances a calendar date by a number of months while clamping the day to the
 * target month's maximum day count (e.g. Jan 31 + 1 month -> Feb 28/29,
 * Mar 31 + 1 month -> Apr 30) and preserving the original anchor day across steps.
 */
function addMonthsSafely(
  baseYear: number,
  baseMonthIndex: number,
  anchorDay: number,
  monthsToAdd: number
): Date {
  const totalMonths = baseYear * 12 + baseMonthIndex + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;
  const maxDayInTargetMonth = new Date(
    targetYear,
    targetMonthIndex + 1,
    0
  ).getDate();
  const safeDay = Math.min(anchorDay, maxDayInTargetMonth);

  return new Date(targetYear, targetMonthIndex, safeDay, 0, 0, 0, 0);
}

/**
 * Computes the date after advancing `steps` billing cycles from the base date.
 */
function advanceByCycle(
  baseDate: Date,
  cycle: BillingCycle,
  steps: number
): Date {
  const baseYear = baseDate.getFullYear();
  const baseMonthIndex = baseDate.getMonth();
  const anchorDay = baseDate.getDate();

  switch (cycle) {
    case 'weekly':
      return new Date(
        baseYear,
        baseMonthIndex,
        anchorDay + steps * 7,
        0,
        0,
        0,
        0
      );
    case 'monthly':
      return addMonthsSafely(baseYear, baseMonthIndex, anchorDay, steps);
    case 'yearly':
      return addMonthsSafely(baseYear, baseMonthIndex, anchorDay, steps * 12);
  }
}

/**
 * Calculates the next billing date in YYYY-MM-DD format from a given start date
 * and billing cycle.
 *
 * - Safely clamps month-end overflows (e.g. Jan 31 -> Feb 28/29, Mar 31 -> Apr 30)
 *   while preserving the original anchor day across subsequent cycles.
 * - If the calculated date is in the past, advances cycle-by-cycle until reaching
 *   today or a future date.
 */
export function getNextBillingDate(
  startDateIso: string,
  cycle: BillingCycle
): string {
  const baseDate = parseDateToLocalMidnight(startDateIso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let step = 1;
  let candidate = advanceByCycle(baseDate, cycle, step);

  while (candidate.getTime() < today.getTime()) {
    step += 1;
    candidate = advanceByCycle(baseDate, cycle, step);
  }

  return formatLocalDateIso(candidate);
}

/**
 * Returns the whole number of calendar days between today and the target billing date.
 * Both dates are pinned to local midnight (00:00:00.000) to avoid timezone and
 * day-boundary discrepancies. Returns 0 for today, positive for future dates,
 * and negative for past dates.
 */
export function getDaysUntilBilling(dateIso: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const target = parseDateToLocalMidnight(dateIso);
  target.setHours(0, 0, 0, 0);

  const diffDays = Math.round((target.getTime() - today.getTime()) / MS_PER_DAY);
  return diffDays === 0 ? 0 : diffDays;
}

/**
 * Converts a subscription's billing amount into its monthly equivalent.
 * - weekly: amount * 4.33
 * - monthly: amount
 * - yearly: amount / 12
 */
export function getMonthlyEquivalent(
  amount: number,
  cycle: BillingCycle
): number {
  switch (cycle) {
    case 'weekly':
      return amount * 4.33;
    case 'monthly':
      return amount;
    case 'yearly':
      return amount / 12;
  }
}

/**
 * Formats a numeric amount with thousand separators, two decimal places,
 * and the specified currency symbol (defaults to the resolved app currency).
 */
export function formatCurrency(
  amount: number,
  currency: string = getDefaultCurrencySymbol(),
  locale?: string
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const isNegative = safeAmount < 0;
  const absAmount = Math.abs(safeAmount);
  const resolvedLocale = locale ?? getIntlLocale(getCurrentLanguage());

  let formattedNumber: string;
  try {
    formattedNumber = new Intl.NumberFormat(resolvedLocale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(absAmount);
  } catch {
    formattedNumber = absAmount.toFixed(2);
  }

  return `${isNegative ? '-' : ''}${currency}${formattedNumber}`;
}
