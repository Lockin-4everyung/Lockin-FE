import { apiRequest, createIdempotencyKey } from '@/shared/api/client';
import type { components, operations } from '@/shared/api/schema';

type Schema = components['schemas'];
// OpenAPI describes nullable strings as empty objects. Use the wire types from the DTOs.
type NullableStrings<T, K extends keyof T> = Omit<T, K> & Partial<Record<K, string | null>>;
export type Create = Schema['CreateCommitmentDto'];
export type Update = NullableStrings<Schema['UpdateCommitmentDto'], 'color'>;
export type Invitation = NullableStrings<Schema['CreatorInvitationSummaryDto'], 'emailSentAt' | 'lastResentAt'>;
export type Commitment = Omit<NullableStrings<Schema['CommitmentDetailDto'],
  'color' | 'inviteUrl' | 'scheduleChangedAt' | 'cancelledAt'>, 'roster' | 'invitations'> & {
  roster: NullableStrings<Schema['RosterMemberDto'], 'displayName' | 'respondedAt'>[];
  invitations?: Invitation[];
};
export type ScheduleItem = Omit<NullableStrings<Schema['ScheduleItemDto'],
  'color' | 'scheduleChangedAt' | 'cancelledAt'>, 'acceptedCount'> & { acceptedCount?: number | null };
type ScheduleParams = NonNullable<operations['ScheduleController_getSchedule_v1']['parameters']['query']>;
type Schedule = { items: ScheduleItem[]; serverNow: string; nextCursor?: string | null };

export function listSchedule(query: ScheduleParams) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value));
  }
  return apiRequest<Schedule>('/schedule?' + params.toString());
}

export function listPendingInvitations() {
  return apiRequest<Schema['PendingInvitationsDto']>('/me/invitations');
}

const path = (id: string) => '/commitments/' + encodeURIComponent(id);

export function command<T>(send: (key: string) => Promise<T>) {
  const key = createIdempotencyKey();
  return () => send(key);
}

export function getCommitment(id: string) {
  return apiRequest<Commitment>(path(id));
}

export function createCommitment(body: Create, idempotencyKey: string) {
  return apiRequest<Commitment>('/commitments', { method: 'POST', body, idempotencyKey });
}

export function updateCommitment(id: string, body: Update, idempotencyKey: string) {
  return apiRequest<Commitment>(path(id), { method: 'PATCH', body, idempotencyKey });
}

export function cancelCommitment(id: string, idempotencyKey: string) {
  return apiRequest<Commitment>(path(id) + '/cancel', { method: 'POST', idempotencyKey });
}

export type Member = Commitment['roster'][number];
export type Outcome = Schema['ReportOutcomeDto']['value'];

export function checkIn(id: string, idempotencyKey: string) {
  return apiRequest<Schema['CheckInSummaryDto']>(path(id) + '/check-in', { method: 'POST', idempotencyKey });
}

export function reportOutcome(id: string, value: Outcome, idempotencyKey: string) {
  return apiRequest<Schema['OutcomeSummaryDto']>(path(id) + '/outcome', { method: 'POST', body: { value }, idempotencyKey });
}

/** Accepted invitees may leave only after the creator changed the time and before it starts. */
export function withdraw(id: string, idempotencyKey: string) {
  return apiRequest<Schema['WithdrawResponseDto']>(path(id) + '/withdraw', { method: 'POST', idempotencyKey });
}

export function resendInvitation(id: string, invitationId: string, idempotencyKey: string) {
  return apiRequest<Schema['ResendInvitationResponseDto']>(
    path(id) + '/invitations/' + encodeURIComponent(invitationId) + '/resend',
    { method: 'POST', idempotencyKey },
  );
}

export const detailQuery = (id: string) => ({
  queryKey: ['commitment', id],
  queryFn: () => getCommitment(id),
  retry: false,
});

export const upcomingQuery = {
  queryKey: ['schedule', 'upcoming'],
  queryFn: () => listSchedule({ scope: 'upcoming' }),
  retry: false,
};
