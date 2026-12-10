import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getTranslations, interpolate } from '../i18n';
import { Subscription } from '../types/subscription';
import { getNextBillingDate } from '../utils/billing';

export const REMINDER_CHANNEL_ID = 'renewo-reminders';

const REMINDER_HOUR = 9;
const REMINDER_MINUTE = 0;
const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_CYCLE_ADVANCE_ATTEMPTS = 120;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function getReminderIdentifier(subscriptionId: string): string {
  return `renewo-reminder-${subscriptionId}`;
}

async function ensureAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }

  const t = getTranslations();
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: t.notifications.channelName,
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#60A5FA',
    sound: 'default',
  });
}

function parseBillingDateLocal(dateIso: string): Date {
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
 * Computes the local 09:00 trigger Date for a given billing date ISO string
 * and lead time in days.
 */
function buildReminderTriggerDate(
  billingDateIso: string,
  remindDaysBefore: number
): Date {
  const billingDate = parseBillingDateLocal(billingDateIso);
  const safeRemindDays = Number.isFinite(remindDaysBefore)
    ? Math.max(0, Math.floor(remindDaysBefore))
    : 0;

  return new Date(
    billingDate.getFullYear(),
    billingDate.getMonth(),
    billingDate.getDate() - safeRemindDays,
    REMINDER_HOUR,
    REMINDER_MINUTE,
    0,
    0
  );
}

/**
 * Resolves the next upcoming local 09:00 reminder trigger date.
 * If the trigger moment for the current billing date is already in the past,
 * advances the billing date cycle-by-cycle until the trigger lies in the future.
 */
function resolveNextTriggerDate(sub: Subscription, now: Date = new Date()): Date {
  let billingDateIso = sub.nextBillingDate;
  let triggerDate = buildReminderTriggerDate(
    billingDateIso,
    sub.remindDaysBefore
  );

  let attempts = 0;
  while (
    triggerDate.getTime() <= now.getTime() &&
    attempts < MAX_CYCLE_ADVANCE_ATTEMPTS
  ) {
    billingDateIso = getNextBillingDate(billingDateIso, sub.billingCycle);
    triggerDate = buildReminderTriggerDate(
      billingDateIso,
      sub.remindDaysBefore
    );
    attempts += 1;
  }

  return triggerDate;
}

/**
 * Checks current notification permissions; requests permission if not yet granted.
 * Returns `true` when notification permission is granted.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  await ensureAndroidNotificationChannel();

  const current = await Notifications.getPermissionsAsync();
  if (current.status === Notifications.PermissionStatus.GRANTED) {
    return true;
  }

  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === Notifications.PermissionStatus.GRANTED;
}

/**
 * Schedules a local reminder notification for an active subscription at 09:00
 * local time, `remindDaysBefore` days prior to renewal.
 *
 * Returns `null` if the subscription is inactive, or the scheduled notification
 * identifier otherwise.
 */
export async function scheduleSubscriptionReminder(
  sub: Subscription
): Promise<string | null> {
  if (!sub.isActive) {
    return null;
  }

  await ensureAndroidNotificationChannel();

  const now = new Date();
  const triggerDate = resolveNextTriggerDate(sub, now);

  if (triggerDate.getTime() <= now.getTime()) {
    return null;
  }

  const t = getTranslations();
  const identifier = await Notifications.scheduleNotificationAsync({
    identifier: getReminderIdentifier(sub.id),
    content: {
      title: interpolate(t.notifications.reminderTitle, { name: sub.name }),
      body: interpolate(t.notifications.reminderBody, {
        name: sub.name,
        days: sub.remindDaysBefore,
        amount: sub.amount,
        currency: sub.currency,
      }),
      sound: 'default',
      data: {
        subscriptionId: sub.id,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
      ...(Platform.OS === 'android'
        ? { channelId: REMINDER_CHANNEL_ID }
        : undefined),
    },
  });

  return identifier;
}

/**
 * Cancels any scheduled reminder notifications belonging to the given subscription.
 */
export async function cancelSubscriptionReminder(
  subscriptionId: string
): Promise<void> {
  const targetIdentifier = getReminderIdentifier(subscriptionId);
  const idsToCancel = new Set<string>([targetIdentifier]);

  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const request of scheduled) {
      const dataSubId = request.content.data?.subscriptionId;
      if (
        request.identifier === targetIdentifier ||
        dataSubId === subscriptionId
      ) {
        idsToCancel.add(request.identifier);
      }
    }
  } catch {
    // Fallback to cancelling the deterministic identifier directly.
  }

  await Promise.all(
    Array.from(idsToCancel).map((id) =>
      Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)
    )
  );
}

/**
 * Clears all previously scheduled local notifications and re-schedules fresh
 * reminders for all active subscriptions.
 */
export async function syncAllReminders(
  subscriptions: Subscription[]
): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();

  for (const sub of subscriptions) {
    if (sub.isActive) {
      await scheduleSubscriptionReminder(sub);
    }
  }
}
