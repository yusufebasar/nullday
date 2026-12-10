export const DEFAULT_TERMS_URL =
  'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

export const DEFAULT_PRIVACY_URL =
  'https://github.com/yusufebasar/nullday/blob/main/PRIVACY.md';

export const DEFAULT_SUPPORT_EMAIL = 'yusufebasar@gmail.com';

export const APPLE_MANAGE_SUBSCRIPTIONS_URL =
  'https://apps.apple.com/account/subscriptions';

function resolveHttpsUrl(envValue: string | undefined, fallback: string): string {
  const trimmed = envValue?.trim();
  if (trimmed && /^https:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export const LEGAL_URLS = {
  termsOfUse: resolveHttpsUrl(
    process.env.EXPO_PUBLIC_TERMS_URL,
    DEFAULT_TERMS_URL
  ),
  privacyPolicy: resolveHttpsUrl(
    process.env.EXPO_PUBLIC_PRIVACY_URL,
    DEFAULT_PRIVACY_URL
  ),
  manageSubscriptions: APPLE_MANAGE_SUBSCRIPTIONS_URL,
} as const;

export const SUPPORT_EMAIL =
  process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || DEFAULT_SUPPORT_EMAIL;
