export type LanguageCode =
  | 'en'
  | 'tr'
  | 'es'
  | 'de'
  | 'fr'
  | 'it'
  | 'pt'
  | 'ru'
  | 'ar'
  | 'ja'
  | 'ko'
  | 'zh'
  | 'hi';

export interface LanguageOption {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  intlLocale: string;
  isRTL: boolean;
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    intlLocale: 'en-US',
    isRTL: false,
  },
  {
    code: 'tr',
    nativeName: 'Türkçe',
    englishName: 'Turkish',
    intlLocale: 'tr-TR',
    isRTL: false,
  },
  {
    code: 'es',
    nativeName: 'Español',
    englishName: 'Spanish',
    intlLocale: 'es-ES',
    isRTL: false,
  },
  {
    code: 'de',
    nativeName: 'Deutsch',
    englishName: 'German',
    intlLocale: 'de-DE',
    isRTL: false,
  },
  {
    code: 'fr',
    nativeName: 'Français',
    englishName: 'French',
    intlLocale: 'fr-FR',
    isRTL: false,
  },
  {
    code: 'it',
    nativeName: 'Italiano',
    englishName: 'Italian',
    intlLocale: 'it-IT',
    isRTL: false,
  },
  {
    code: 'pt',
    nativeName: 'Português',
    englishName: 'Portuguese',
    intlLocale: 'pt-BR',
    isRTL: false,
  },
  {
    code: 'ru',
    nativeName: 'Русский',
    englishName: 'Russian',
    intlLocale: 'ru-RU',
    isRTL: false,
  },
  {
    code: 'ar',
    nativeName: 'العربية',
    englishName: 'Arabic',
    intlLocale: 'ar-SA',
    isRTL: true,
  },
  {
    code: 'ja',
    nativeName: '日本語',
    englishName: 'Japanese',
    intlLocale: 'ja-JP',
    isRTL: false,
  },
  {
    code: 'ko',
    nativeName: '한국어',
    englishName: 'Korean',
    intlLocale: 'ko-KR',
    isRTL: false,
  },
  {
    code: 'zh',
    nativeName: '中文',
    englishName: 'Chinese (Simplified)',
    intlLocale: 'zh-CN',
    isRTL: false,
  },
  {
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    intlLocale: 'hi-IN',
    isRTL: false,
  },
] as const;

export type CategoryKey =
  | 'entertainment'
  | 'music'
  | 'cloud'
  | 'ai'
  | 'shopping'
  | 'productivity'
  | 'gaming'
  | 'general';

export interface LegalSectionCopy {
  title: string;
  body: string;
  bullets?: readonly string[];
}

export interface BenefitCopy {
  title: string;
  detail: string;
}

export interface Translations {
  common: {
    close: string;
    cancel: string;
    save: string;
    delete: string;
    general: string;
    active: string;
    paused: string;
    pro: string;
    proActive: string;
    free: string;
    all: string;
    upgradeToPro: string;
    retry: string;
  };
  tabs: {
    overview: string;
    subscriptions: string;
    settings: string;
  };
  cycles: {
    weekly: string;
    monthly: string;
    yearly: string;
  };
  categories: Record<CategoryKey, string>;
  loading: {
    preparingApp: string;
  };
  home: {
    brandSubtitle: string;
    monthlyTotalLabel: string;
    activeCount: string;
    yearlyProjection: string;
    yearlyProjectionHint: string;
    upcomingTitle: string;
    upcomingWindow: string;
    emptyTitle: string;
    emptySubtitle: string;
    renewalLabel: string;
    markPaidButton: string;
    markPaidAccessibility: string;
    badgeToday: string;
    badgeTomorrow: string;
    badgeDaysLeft: string;
    badgeOverdue: string;
  };
  subscriptions: {
    title: string;
    recordCount: string;
    proUnlimited: string;
    quotaUsed: string;
    removeLimit: string;
    searchPlaceholder: string;
    clearSearch: string;
    editAccessibility: string;
    nextPaymentLabel: string;
    daysFromNow: string;
    pausedHint: string;
    emptyNoRecordsTitle: string;
    emptyNoRecordsSubtitle: string;
    emptyNoMatchTitle: string;
    emptyNoMatchSubtitle: string;
    addAccessibility: string;
  };
  form: {
    addTitle: string;
    editTitle: string;
    popularServices: string;
    nameLabel: string;
    namePlaceholder: string;
    categoryLabel: string;
    categoryPlaceholder: string;
    amountLabel: string;
    billingCycleLabel: string;
    nextBillingDateLabel: string;
    openCalendarAccessibility: string;
    calendarBadge: string;
    quickToday: string;
    quickNextWeek: string;
    quickNextMonth: string;
    quickNextYear: string;
    remindLabel: string;
    remindDaysBefore: string;
    accentColorLabel: string;
    activeSwitchTitle: string;
    activeSwitchSubtitle: string;
    saveNew: string;
    saveChanges: string;
    deleteButton: string;
    deleteConfirmTitle: string;
    deleteConfirmMessage: string;
    errorNameRequired: string;
    errorAmountInvalid: string;
    errorDateInvalid: string;
  };
  calendar: {
    title: string;
    closeBackdropAccessibility: string;
    prevYear: string;
    prevMonth: string;
    nextMonth: string;
    nextYear: string;
    months: readonly [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
    ];
    monthsShort: readonly [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
    ];
    weekdaysShort: readonly [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
    ];
  };
  paywall: {
    pill: string;
    limitHeadline: string;
    upgradeHeadline: string;
    limitSubheadline: string;
    upgradeSubheadline: string;
    benefits: readonly [BenefitCopy, BenefitCopy, BenefitCopy];
    loadingTitle: string;
    loadingSubtitle: string;
    errorTitle: string;
    emptyError: string;
    loadErrorFallback: string;
    badgePopular: string;
    badgeOneTime: string;
    badgeSavings: string;
    perYear: string;
    perMonth: string;
    perWeek: string;
    oneTime: string;
    monthlyEquivalent: string;
    descLifetime: string;
    descYearly: string;
    descMonthly: string;
    disclosureText: string;
    termsLink: string;
    privacyLink: string;
    buyButton: string;
    buyWithPrice: string;
    restoreButton: string;
    restoreNoneFound: string;
    linkErrorTitle: string;
    linkErrorUnsupported: string;
    linkErrorGeneric: string;
  };
  settings: {
    title: string;
    freePlanTitle: string;
    proPlanSubtitle: string;
    freePlanSubtitle: string;
    upgradeButton: string;
    restoreButton: string;
    manageSubscriptionButton: string;
    manageSubscriptionLabel: string;
    restoreSuccessTitle: string;
    restoreSuccessMessage: string;
    restoreFailedTitle: string;
    restoreNoneTitle: string;
    restoreNoneMessage: string;
    notificationsTitle: string;
    notificationsGrantedSubtitle: string;
    notificationsNeededSubtitle: string;
    statusOn: string;
    statusOff: string;
    statusPending: string;
    requestPermissionButton: string;
    openSettingsButton: string;
    openSettingsErrorTitle: string;
    openSettingsErrorMessage: string;
    languageCardTitle: string;
    languageCardSubtitle: string;
    languageRowLabel: string;
    languageModalTitle: string;
    languageModalSubtitle: string;
    legalCardTitle: string;
    legalCardSubtitle: string;
    privacyRowTitle: string;
    privacyRowSubtitle: string;
    kvkkRowTitle: string;
    kvkkRowSubtitle: string;
    termsRowTitle: string;
    termsRowSubtitle: string;
    devTitle: string;
    devSubtitle: string;
    devOverrideLabel: string;
    devOverrideHint: string;
    resetTitle: string;
    resetSubtitle: string;
    resetButton: string;
    resetArmedButton: string;
    resettingButton: string;
    resetConfirmTitle: string;
    resetConfirmMessage: string;
    resetConfirmYes: string;
    footerNote: string;
  };
  legal: {
    badge: string;
    privacyTab: string;
    kvkkTab: string;
    privacyHeading: string;
    kvkkHeading: string;
    privacySummary: string;
    kvkkSummary: string;
    lastUpdatedLabel: string;
    lastUpdatedDate: string;
    webPrivacyLink: string;
    termsLink: string;
    acknowledgeButton: string;
    privacySections: readonly LegalSectionCopy[];
    kvkkSections: readonly LegalSectionCopy[];
  };
  notifications: {
    channelName: string;
    reminderTitle: string;
    reminderBody: string;
  };
  purchases: {
    planYearly: string;
    planMonthly: string;
    planLifetime: string;
    planDefault: string;
    notConfigured: string;
    storeConnectError: string;
    purchaseNotActive: string;
    errNetwork: string;
    errPending: string;
    errAlreadyPurchased: string;
    errNotAllowed: string;
    errStoreProblem: string;
    errGeneric: string;
    restoreConnectError: string;
  };
}
