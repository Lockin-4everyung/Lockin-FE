import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

export type HistoryFilter = 'completed' | 'left_early' | 'unconfirmed';
export type HistoryItem = components['schemas']['ScheduleItemDto'];

export function getHistory(q: string, filter?: HistoryFilter, cursor?: string) {
  const params = new URLSearchParams({ scope: 'history', limit: '20' });
  if (q) params.set('q', q);
  if (filter) params.set('filter', filter);
  if (cursor) params.set('cursor', cursor);
  return apiRequest<components['schemas']['ScheduleResponseDto']>('/schedule?' + params.toString());
}
