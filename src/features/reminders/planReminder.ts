import { formatVietnamTime } from '@/shared/domain/vietnamTime';

export type ReminderItem = {
  id: string;
  purpose: string;
  startsAt: string;
  myRole: 'creator' | 'invitee';
  response?: 'accepted' | 'pending' | 'declined' | 'expired' | 'revoked' | null;
  cancelled: boolean;
};

export function reminderTime(startsAt: string) {
  return Date.parse(startsAt) - 10 * 60_000;
}

export function planReminder(item: ReminderItem, nowMs: number) {
  const target = reminderTime(item.startsAt);
  if (item.cancelled || (item.myRole !== 'creator' && item.response !== 'accepted') || !Number.isFinite(target) || target <= nowMs) {
    return null;
  }
  return {
    commitmentId: item.id,
    startsAt: item.startsAt,
    target,
    body: `${item.purpose} bắt đầu lúc ${formatVietnamTime(item.startsAt)}`,
  };
}
