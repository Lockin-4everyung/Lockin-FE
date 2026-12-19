import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';
import type { ReminderItem } from './planReminder';

type SchedulePage = components['schemas']['ScheduleResponseDto'];

export async function getUpcomingReminderItems(): Promise<ReminderItem[]> {
  const items: ReminderItem[] = [];
  let cursor: string | undefined;
  do {
    const params = new URLSearchParams({ scope: 'upcoming', limit: '100' });
    if (cursor) params.set('cursor', cursor);
    const page: SchedulePage = await apiRequest<SchedulePage>('/schedule?' + params.toString());
    // The upcoming schedule endpoint returns creator or accepted invitee memberships only.
    items.push(...page.items.map(item => ({
      id: item.id, purpose: item.purpose, startsAt: item.startsAt,
      myRole: item.myRole, response: 'accepted' as const,
      cancelled: item.effectiveStatus === 'cancelled',
    })));
    const nextCursor: unknown = page.nextCursor;
    if (typeof nextCursor === 'string' && nextCursor === cursor) throw new Error('Invalid schedule cursor');
    cursor = typeof nextCursor === 'string' ? nextCursor : undefined;
  } while (cursor);
  return items;
}
