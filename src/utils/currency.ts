import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';

export const CURRENCY_STORAGE_KEY = '@nullday_currency_v1';

export type SupportedCurrencyCode = 'USD' | 'EUR' | 'GBP' | 'TRY';

export interface CurrencyOption {
  code: SupportedCurrencyCode;
  symbol: string;
}

export const SUPPORTED_CURRENCIES: readonly CurrencyOption[] = [
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: '€' },
  { code: 'GBP', symbol: '£' },
  { code: 'TRY', symbol: '₺' },
] as const;

export const FALLBACK_CURRENCY_CODE: SupportedCurrencyCode = 'USD';
export const FALLBACK_CURRENCY_SYMBOL = '$';

const SUPPORTED_CURRENCY_CODES: ReadonlySet<string> = new Set<string>(
  SUPPORTED_CURRENCIES.map((item) => item.code)
);

const CODE_TO_SYMBOL: Record<SupportedCurrencyCode, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  TRY: '₺',
};

const SYMBOL_TO_CODE: Record<string, SupportedCurrencyCode> = {
  $: 'USD',
  '€': 'EUR',
  '£': 'GBP',
  '₺': 'TRY',
};

/**
 * ISO 3166-1 alpha-2 region codes mapped to ISO 4217 currency codes for the
 * app's supported currencies. Any region not listed here resolves to USD.
 */
const REGION_TO_CURRENCY_CODE: Record<string, SupportedCurrencyCode> = {
  // United States & USD territories/economies
  US: 'USD',
  AS: 'USD',
  BQ: 'USD',
  EC: 'USD',
  FM: 'USD',
  GU: 'USD',
  IO: 'USD',
  MH: 'USD',
  MP: 'USD',
  PA: 'USD',
  PR: 'USD',
  PW: 'USD',
  SV: 'USD',
  TC: 'USD',
  TL: 'USD',
  UM: 'USD',
  VG: 'USD',
  VI: 'USD',

  // Turkey
  TR: 'TRY',

  // United Kingdom & Crown Dependencies
  GB: 'GBP',
  GG: 'GBP',
  IM: 'GBP',
  JE: 'GBP',

  // Eurozone & Euro-using territories
  AD: 'EUR',
  AT: 'EUR',
  AX: 'EUR',
  BE: 'EUR',
  BL: 'EUR',
  CY: 'EUR',
  DE: 'EUR',
  EE: 'EUR',
  ES: 'EUR',
  FI: 'EUR',
  FR: 'EUR',
  GF: 'EUR',
  GP: 'EUR',
  GR: 'EUR',
  HR: 'EUR',
  IE: 'EUR',
  IT: 'EUR',
  LT: 'EUR',
  LU: 'EUR',
  LV: 'EUR',
  MC: 'EUR',
  ME: 'EUR',
  MF: 'EUR',
  MQ: 'EUR',
  MT: 'EUR',
  NL: 'EUR',
  PM: 'EUR',
  PT: 'EUR',
  RE: 'EUR',
  SI: 'EUR',
  SK: 'EUR',
  SM: 'EUR',
  VA: 'EUR',
  XK: 'EUR',
  YT: 'EUR',
};

export function isSupportedCurrencyCode(
  code: unknown
): code is SupportedCurrencyCode {
  return (
    typeof code === 'string' &&
    SUPPORTED_CURRENCY_CODES.has(code.trim().toUpperCase())
  );
}

export function normalizeCurrencyCode(
  value: unknown
): SupportedCurrencyCode | null {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const fromSymbol = SYMBOL_TO_CODE[trimmed];
  if (fromSymbol) {
    return fromSymbol;
  }

  const upper = trimmed.toUpperCase();
  if (isSupportedCurrencyCode(upper)) {
    return upper;
  }

  return null;
}

export function getCurrencySymbol(code: SupportedCurrencyCode): string {
  return CODE_TO_SYMBOL[code] ?? FALLBACK_CURRENCY_SYMBOL;
}

function getDeviceLocaleCandidates(): string[] {
  const candidates: string[] = [];

  try {
    if (Platform.OS === 'ios') {
      const settings = NativeModules.SettingsManager?.settings as
        | { AppleLocale?: string; AppleLanguages?: string[] }
        | undefined;
      if (typeof settings?.AppleLocale === 'string' && settings.AppleLocale) {
        candidates.push(settings.AppleLocale);
      }
      if (Array.isArray(settings?.AppleLanguages)) {
        for (const lang of settings.AppleLanguages) {
          if (typeof lang === 'string' && lang) {
            candidates.push(lang);
          }
        }
      }
    } else if (Platform.OS === 'android') {
      const localeId = NativeModules.I18nManager?.localeIdentifier as
        | string
        | undefined;
      if (typeof localeId === 'string' && localeId) {
        candidates.push(localeId);
      }
    }
  } catch {
    // Ignore native settings lookup errors and fall back to Intl.
  }

  try {
    const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;
    if (typeof intlLocale === 'string' && intlLocale) {
      candidates.push(intlLocale);
    }
  } catch {
    // Ignore Intl errors.
  }

  return candidates;
}

function extractExplicitCurrencyExtension(rawLocale: string): string | null {
  // iOS AppleLocale may contain "@currency=EUR" or BCP-47 "-u-cu-eur"
  const appleMatch = /@currency=([A-Za-z]{3})\b/i.exec(rawLocale);
  if (appleMatch) {
    return appleMatch[1].toUpperCase();
  }

  const bcp47Match = /-u-(?:[a-z0-9]+-)*cu-([a-z]{3})\b/i.exec(rawLocale);
  if (bcp47Match) {
    return bcp47Match[1].toUpperCase();
  }

  return null;
}

function extractRegionCode(rawLocale: string): string | null {
  // Strip any "@..." ICU keywords and "-u-..." Unicode extensions before splitting.
  const base = rawLocale.trim().split('@')[0].split(/-u-/i)[0];
  const parts = base.split(/[-_]/).filter(Boolean);

  // Skip index 0 (language subtag); look for an ISO 3166-1 alpha-2 region subtag.
  for (let i = 1; i < parts.length; i += 1) {
    const segment = parts[i];
    if (/^[A-Za-z]{2}$/.test(segment)) {
      return segment.toUpperCase();
    }
  }

  return null;
}

/**
 * Detects the device's locale/region currency code on first launch.
 * Returns the matching supported currency code if supported, or USD otherwise.
 */
export function detectDeviceCurrencyCode(): SupportedCurrencyCode {
  const candidates = getDeviceLocaleCandidates();

  // 1. Honor explicit locale currency tag if present (e.g. "en_US@currency=EUR").
  for (const candidate of candidates) {
    const explicitCode = extractExplicitCurrencyExtension(candidate);
    if (explicitCode) {
      return isSupportedCurrencyCode(explicitCode)
        ? explicitCode
        : FALLBACK_CURRENCY_CODE;
    }
  }

  // 2. Resolve from the primary region subtag (e.g. "en_TR" -> TR -> TRY,
  //    "de-DE" -> DE -> EUR, "ja-JP" -> JP -> unsupported -> USD).
  for (const candidate of candidates) {
    const region = extractRegionCode(candidate);
    if (region) {
      return REGION_TO_CURRENCY_CODE[region] ?? FALLBACK_CURRENCY_CODE;
    }
  }

  // 3. Fallback when locale has no region subtag at all: map unambiguous single-currency language.
  for (const candidate of candidates) {
    const primaryLang = candidate.trim().toLowerCase().split(/[-_@]/)[0];
    if (primaryLang === 'tr') {
      return 'TRY';
    }
  }

  return FALLBACK_CURRENCY_CODE;
}

let activeCurrencyCode: SupportedCurrencyCode = detectDeviceCurrencyCode();

export function getDefaultCurrencyCode(): SupportedCurrencyCode {
  return activeCurrencyCode;
}

export function getDefaultCurrencySymbol(): string {
  return getCurrencySymbol(activeCurrencyCode);
}

/**
 * Loads the user's saved currency preference if present.
 * When no preference has been saved yet (first launch), resolves automatically
 * from the device's locale/region currency code with a USD fallback.
 */
export async function loadSavedCurrencyPreference(): Promise<SupportedCurrencyCode> {
  try {
    const stored = await AsyncStorage.getItem(CURRENCY_STORAGE_KEY);
    const normalized = normalizeCurrencyCode(stored);
    if (normalized) {
      activeCurrencyCode = normalized;
      return normalized;
    }
  } catch {
    // Ignore storage read errors and fall back to device locale detection.
  }

  const detected = detectDeviceCurrencyCode();
  activeCurrencyCode = detected;
  return detected;
}

/**
 * Persists a manually selected currency preference so subsequent launches and
 * new subscriptions keep the user's chosen currency untouched.
 */
export async function saveCurrencyPreference(
  codeOrSymbol: string
): Promise<SupportedCurrencyCode> {
  const normalized = normalizeCurrencyCode(codeOrSymbol);
  if (!normalized) {
    return activeCurrencyCode;
  }

  activeCurrencyCode = normalized;
  try {
    await AsyncStorage.setItem(CURRENCY_STORAGE_KEY, normalized);
  } catch {
    // Keep in-memory selection even if storage write fails.
  }

  return normalized;
}
