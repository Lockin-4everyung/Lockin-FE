import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

type Dto = components['schemas'];

export function getMe() {
  return apiRequest<Dto['UserProfileDto']>('/me');
}

export function updateMe(body: Dto['UpdateProfileDto'], idempotencyKey: string) {
  return apiRequest<Dto['UserProfileDto']>('/me', { method: 'PATCH', body, idempotencyKey });
}
