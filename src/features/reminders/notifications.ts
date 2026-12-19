import AsyncStorage from '@react-native-async-storage/async-storage';
import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { readReminderSetting } from '@/features/profile/reminderSetting';
import { serverNow } from '@/shared/api/client';
import { getSession, sessionVersion } from '@/shared/storage/session';
import { planReminder, type ReminderItem } from './planReminder';

const channelId = 'study-reminders';
const storageKey = (userId: string) => `lockin.notifications.${userId}`;
let queue: Promise<unknown> = Promise.resolve();

function serialize<T>(task: () => Promise<T>) {
  const result = queue.then(task);
  queue = result.catch(() => undefined);
  return result;
}

export async function ensureReminderChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: 'Nhắc giờ học',
      importance: AndroidImportance.HIGH,
    });
  }
}

export async function reminderPermissionGranted() {
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return false;
  if (Platform.OS === 'android') {
    const channel = await Notifications.getNotificationChannelAsync(channelId);
    if (channel?.importance === AndroidImportance.NONE) return false;
  }
  return true;
}

export async function requestReminderPermission() {
  await ensureReminderChannel();
  await Notifications.requestPermissionsAsync();
  const granted = await reminderPermissionGranted();
  if (granted && Platform.OS === 'android' && !isRunningInExpoGo() && !(await Notifications.getExactAlarmPermissionsAsync()).granted) {
    await Notifications.requestExactAlarmPermissionsAsync();
  }
  return granted;
}

function belongsToUser(data: Record<string, unknown> | undefined, userId: string): data is Record<string, unknown> {
  return data?.lockinReminder === true && data.userId === userId;
}

async function reconcile(userId: string, items: ReminderItem[]) {
  const nowMs = serverNow().getTime();
  const plans = new Map(items.flatMap(item => {
    const plan = planReminder(item, nowMs);
    return plan ? [[item.id, plan] as const] : [];
  }));
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const ids: Record<string, string> = {};

  for (const notification of scheduled) {
    const data = notification.content.data;
    if (!belongsToUser(data, userId)) continue;
    const id = typeof data.commitmentId === 'string' ? data.commitmentId : '';
    const plan = plans.get(id);
    const triggerAt = plan ? Date.now() + plan.target - serverNow().getTime() : NaN;
    if (plan && !ids[id] && data.startsAt === plan.startsAt && notification.content.body === plan.body
      && typeof data.triggerAt === 'number' && Math.abs(data.triggerAt - triggerAt) < 30_000) {
      ids[id] = notification.identifier;
    } else {
      await Notifications.cancelScheduledNotificationAsync(notification.identifier);
    }
  }

  for (const [id, plan] of plans) {
    if (ids[id]) continue;
    const delay = plan.target - serverNow().getTime();
    if (delay <= 0) continue;
    const triggerAt = Date.now() + delay;
    ids[id] = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'LockIn',
        body: plan.body,
        data: { lockinReminder: true, userId, commitmentId: id, startsAt: plan.startsAt, triggerAt },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(triggerAt), channelId },
    });
  }
  await AsyncStorage.setItem(storageKey(userId), JSON.stringify(ids));
}

export async function syncReminders(items: ReminderItem[]) {
  const version = sessionVersion();
  const session = await getSession();
  if (!session) return;
  const userId = session.user.id;
  return serialize(async () => {
    if (version !== sessionVersion()) return;
    const enabled = await readReminderSetting(userId);
    const allowed = enabled && await reminderPermissionGranted();
    if (allowed) await ensureReminderChannel();
    await reconcile(userId, allowed ? items : []);
  });
}

export function cancelAllReminders(userId: string) {
  return serialize(async () => {
    const stored = await AsyncStorage.getItem(storageKey(userId));
    const ids = new Set<string>(stored ? Object.values(JSON.parse(stored) as Record<string, string>) : []);
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    scheduled.filter(item => belongsToUser(item.content.data, userId)).forEach(item => ids.add(item.identifier));
    for (const id of ids) await Notifications.cancelScheduledNotificationAsync(id);
    await AsyncStorage.removeItem(storageKey(userId));
    const presented = await Notifications.getPresentedNotificationsAsync();
    for (const item of presented) {
      if (belongsToUser(item.request.content.data, userId)) await Notifications.dismissNotificationAsync(item.request.identifier);
    }
  });
}
