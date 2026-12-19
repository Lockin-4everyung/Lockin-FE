import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

type Dto = components['schemas'];

export function getInvitation(token: string) {
  return apiRequest<Dto['InvitationPreviewDto']>('/invitations/by-token/' + encodeURIComponent(token));
}

export function respondToInvitation(token: string, action: Dto['RespondInvitationDto']['action'], idempotencyKey: string) {
  return apiRequest<Dto['RespondInvitationResponseDto']>(
    '/invitations/by-token/' + encodeURIComponent(token) + '/respond',
    { method: 'POST', body: { action }, idempotencyKey },
  );
}
