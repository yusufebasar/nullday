import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';

import { ar } from './locales/ar';
import { de } from './locales/de';
import { en } from './locales/en';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { hi } from './locales/hi';
import { it } from './locales/it';
import { ja } from './locales/ja';
import { ko } from './locales/ko';
import { pt } from './locales/pt';
import { ru } from './locales/ru';
import { tr } from './locales/tr';
import { zh } from './locales/zh';
import {
  LanguageCode,
  LanguageOption,
  SUPPORTED_LANGUAGES,
  Translations,
} from './types';

export const LANGUAGE_STORAGE_KEY = '@nullday_language_v1';
export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export const TRANSLATIONS_BY_LANGUAGE: Record<LanguageCode, Translations> = {
  en,
  tr,
  es,
  de,
  fr,
  it,
  pt,
  ru,
  ar,
  ja,
  ko,
  zh,
  hi,
};

const SUPPORTED_CODES: ReadonlySet<string> = new Set<string>(
  SUPPORTED_LANGUAGES.map((item) => item.code)
);

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isSupportedLanguage(code: unknown): code is LanguageCode {
  return typeof code === 'string' && SUPPORTED_CODES.has(code);
}

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return (
    SUPPORTED_LANGUAGES.find((item) => item.code === code) ??
    SUPPORTED_LANGUAGES[0]
  );
}

export function getIntlLocale(code: LanguageCode): string {
  return getLanguageOption(code).intlLocale;
}

function normalizeLocaleToLanguageCode(rawLocale: string | undefined): LanguageCode | null {
  if (!rawLocale || typeof rawLocale !== 'string') {
    return null;
  }

  const primary = rawLocale.trim().toLowerCase().split(/[-_]/)[0];
  return isSupportedLanguage(primary) ? primary : null;
}

/**
 * Detects the device's current locale without requiring external native pods
 * or network calls. Falls back to English ('en') for unsupported locales.
 */
export function detectDeviceLanguage(): LanguageCode {
  const candidates: (string | undefined)[] = [];

  try {
    if (Platform.OS === 'ios') {
      const settings = NativeModules.SettingsManager?.settings as
        | { AppleLocale?: string; AppleLanguages?: string[] }
        | undefined;
      if (settings?.AppleLocale) {
        candidates.push(settings.AppleLocale);
      }
      if (Array.isArray(settings?.AppleLanguages)) {
        candidates.push(...settings.AppleLanguages);
      }
    } else if (Platform.OS === 'android') {
      const localeId = NativeModules.I18nManager?.localeIdentifier as
        | string
        | undefined;
      if (localeId) {
        candidates.push(localeId);
      }
    }
  } catch {
    // Ignore native settings lookup errors and fall back to Intl.
  }

  try {
    const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;
    if (intlLocale) {
      candidates.push(intlLocale);
    }
  } catch {
    // Ignore Intl errors.
  }

  for (const candidate of candidates) {
    const matched = normalizeLocaleToLanguageCode(candidate);
    if (matched) {
      return matched;
    }
  }

  return DEFAULT_LANGUAGE;
}

let activeLanguage: LanguageCode = detectDeviceLanguage();

export function getCurrentLanguage(): LanguageCode {
  return activeLanguage;
}

export function setCurrentLanguage(code: LanguageCode): void {
  activeLanguage = code;
}

export function getTranslations(
  code: LanguageCode = activeLanguage
): Translations {
  return TRANSLATIONS_BY_LANGUAGE[code] ?? TRANSLATIONS_BY_LANGUAGE.en;
}

export async function loadSavedLanguage(): Promise<LanguageCode> {
  try {
    const stored = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isSupportedLanguage(stored)) {
      activeLanguage = stored;
      return stored;
    }
  } catch {
    // Ignore storage read failures and fall back to device locale.
  }

  const detected = detectDeviceLanguage();
  activeLanguage = detected;
  return detected;
}

export async function saveLanguagePreference(code: LanguageCode): Promise<void> {
  activeLanguage = code;
  try {
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  } catch {
    // Keep in-memory selection even if storage write fails.
  }
}

export function interpolate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) {
    return template;
  }

  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = params[key];
    return value !== undefined ? String(value) : match;
  });
}

/**
 * Formats an ISO YYYY-MM-DD date string into a concise localized calendar date
 * (without UTC timezone shift), while keeping stored values strictly YYYY-MM-DD.
 */
export function formatLocalizedDate(
  dateIso: string,
  code: LanguageCode = activeLanguage
): string {
  const trimmed = dateIso.trim();
  const match = ISO_DATE_REGEX.exec(trimmed);

  let year: number;
  let monthIndex: number;
  let day: number;

  if (match) {
    year = Number(match[1]);
    monthIndex = Number(match[2]) - 1;
    day = Number(match[3]);
  } else {
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return dateIso;
    }
    year = parsed.getFullYear();
    monthIndex = parsed.getMonth();
    day = parsed.getDate();
  }

  const translations = getTranslations(code);
  const shortMonth = translations.calendar.monthsShort[monthIndex];
  if (!shortMonth) {
    return dateIso;
  }

  if (code === 'ja' || code === 'zh') {
    return `${year}年${shortMonth}${day}日`;
  }
  if (code === 'ko') {
    return `${year}년 ${shortMonth} ${day}일`;
  }
  if (code === 'en') {
    return `${shortMonth} ${day}, ${year}`;
  }

  return `${day} ${shortMonth} ${year}`;
}

export { SUPPORTED_LANGUAGES };
export type { LanguageCode, LanguageOption, Translations };
