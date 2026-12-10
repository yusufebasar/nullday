import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  detectDeviceLanguage,
  formatLocalizedDate,
  getIntlLocale,
  getLanguageOption,
  getTranslations,
  interpolate,
  LanguageCode,
  LanguageOption,
  loadSavedLanguage,
  saveLanguagePreference,
  setCurrentLanguage,
  SUPPORTED_LANGUAGES,
  Translations,
} from './index';

export interface I18nContextValue {
  language: LanguageCode;
  languageOption: LanguageOption;
  intlLocale: string;
  isRTL: boolean;
  t: Translations;
  supportedLanguages: readonly LanguageOption[];
  isLanguageLoaded: boolean;
  setLanguage: (code: LanguageCode) => Promise<void>;
  formatText: (
    template: string,
    params?: Record<string, string | number>
  ) => string;
  formatDate: (dateIso: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export interface I18nProviderProps {
  children: React.ReactNode;
  onLanguageChanged?: (code: LanguageCode) => void;
}

export const I18nProvider: React.FC<I18nProviderProps> = ({
  children,
  onLanguageChanged,
}) => {
  const [language, setLanguageState] = useState<LanguageCode>(() =>
    detectDeviceLanguage()
  );
  const [isLanguageLoaded, setIsLanguageLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function hydrateLanguage() {
      const resolved = await loadSavedLanguage();
      if (isMounted) {
        setCurrentLanguage(resolved);
        setLanguageState(resolved);
        setIsLanguageLoaded(true);
      }
    }

    void hydrateLanguage();

    return () => {
      isMounted = false;
    };
  }, []);

  const setLanguage = useCallback(
    async (code: LanguageCode) => {
      setCurrentLanguage(code);
      setLanguageState(code);
      await saveLanguagePreference(code);
      onLanguageChanged?.(code);
    },
    [onLanguageChanged]
  );

  const value = useMemo<I18nContextValue>(() => {
    const languageOption = getLanguageOption(language);
    return {
      language,
      languageOption,
      intlLocale: getIntlLocale(language),
      isRTL: languageOption.isRTL,
      t: getTranslations(language),
      supportedLanguages: SUPPORTED_LANGUAGES,
      isLanguageLoaded,
      setLanguage,
      formatText: interpolate,
      formatDate: (dateIso: string) => formatLocalizedDate(dateIso, language),
    };
  }, [language, isLanguageLoaded, setLanguage]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
}
