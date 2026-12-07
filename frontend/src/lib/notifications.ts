import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { addDays } from 'date-fns';
import { api } from './api';
import { fromYmdhm, timeLabel, ymd } from './dates';
import type { Pet } from './types';

/**
 * Local reminders, scheduled on the device. Rather than mapping recurrence rules onto
 * per-platform trigger types, we expand the next 14 days of occurrences (the server does
 * the recurrence math) and schedule each as a one-off DATE trigger. Re-run whenever data
 * changes or the app returns to the foreground. iOS allows 64 pending; we cap at 60.
 */

export const remindersSupported = true;

const HORIZON_DAYS = 14;
const MAX_PENDING = 60;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensurePermission(ask: boolean): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return true;
  if (!ask || !current.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return res.granted;
}

/** On sign-out: the next person on this phone shouldn't get the last one's reminders. */
export async function clearNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

let syncing: Promise<void> | null = null;

export function syncNotifications(): Promise<void> {
  // Coalesce overlapping calls; the last data wins on the next run anyway.
  if (!syncing) syncing = doSync().finally(() => (syncing = null));
  return syncing;
}

async function doSync() {
  const now = new Date();
  const start = ymd(addDays(now, -1)); // a "1 day before" reminder for tomorrow starts today
  const end = ymd(addDays(now, HORIZON_DAYS));
  const [events, tasks, pet] = await Promise.all([
    api.listEvents(start, end),
    api.listTasks(),
    api.getPet().catch(() => null as Pet | null),
  ]);
  const catName = pet?.name || 'your foster cat';

  const pending: { at: Date; title: string; body: string }[] = [];
  for (const ev of events) {
    if (ev.reminder_minutes === null) continue;
    const startAt = ev.all_day ? fromYmdhm(ev.occurrence_start.slice(0, 10) + 'T09:00') : fromYmdhm(ev.occurrence_start);
    const at = new Date(startAt.getTime() - ev.reminder_minutes * 60000);
    if (at <= now) continue;
    const when = ev.all_day ? 'Today' : ev.reminder_minutes === 0 ? 'Now' : `At ${timeLabel(ev.occurrence_start)}`;
    const body = ev.category === 'medication' ? `${when} · for ${catName}` : ev.notes ? `${when} · ${ev.notes.split('\n')[0]}` : when;
    pending.push({ at, title: ev.title, body });
  }
  for (const t of tasks) {
    if (t.completed || !t.due_date || !t.due_time) continue;
    const at = fromYmdhm(`${t.due_date}T${t.due_time}`);
    if (at <= now || at > addDays(now, HORIZON_DAYS)) continue;
    pending.push({ at, title: t.title, body: 'Task due now' });
  }
  pending.sort((a, b) => a.at.getTime() - b.at.getTime());

  // Ask for permission in context: the first time there is actually something to remind about.
  if (!(await ensurePermission(pending.length > 0))) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const n of pending.slice(0, MAX_PENDING)) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: n.at,
        ...(Platform.OS === 'android' ? { channelId: 'reminders' } : {}),
      },
    });
  }
}
