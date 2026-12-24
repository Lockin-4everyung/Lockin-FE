import type { Commitment, Create, Invitation, Member, Outcome, Update } from './data';

export const timezone = 'Asia/Ho_Chi_Minh';
const hour = 3_600_000;
const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

// Vietnam uses UTC+7 throughout the year, regardless of the phone's timezone.
const localDate = (value: string | number) => new Date(new Date(value).getTime() + 7 * hour);
export const dayKey = (value: string | number) => localDate(value).toISOString().slice(0, 10);
export const time = (value: string | number) => localDate(value).toISOString().slice(11, 16);

export const fiveMinutes = 300_000;

export function onTimeCutoff(start: number, end: number) {
  return Math.min(start + fiveMinutes, end);
}

export function checkInWindow(start: number, end: number, now: number) {
  if (now >= end) return 'ended';
  if (now < start - fiveMinutes) return 'early';
  return now <= onTimeCutoff(start, end) ? 'on_time' : 'late';
}

export function availableOutcome(member: Pick<Member, 'checkIn' | 'outcome'>, end: number, now: number): Outcome | null {
  if (!member.checkIn || member.outcome) return null;
  return now < end ? 'left_early' : 'completed';
}

export function countdown(ms: number) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return Math.floor(seconds / 3600) + ':' + pad(Math.floor(seconds / 60) % 60) + ':' + pad(seconds % 60);
}

export function dayLabel(value: string | number, now: number) {
  const date = localDate(value);
  const label = dayKey(value) === dayKey(now) ? 'Hôm nay' : weekdays[date.getUTCDay()];
  return label + ', ' + date.getUTCDate() + '/' + (date.getUTCMonth() + 1);
}

export function initialTimes(now: number) {
  const start = (Math.floor(now / hour) + 1) * hour;
  return { start, end: start + 90 * 60_000 };
}

export function moveStart({ start, end }: { start: number; end: number }, next: number) {
  return { start: next, end: next + (end > start ? end - start : 90 * 60_000) };
}

/**
 * The end picker returns a clock time on the old end date. Use its first occurrence after start,
 * so 22:00 → 00:30 ends the next day. The same clock time as start stays invalid (end must be after start).
 */
export function endAfter(start: number, picked: number) {
  const day = 24 * hour;
  return start + ((picked - start) % day + day) % day;
}

export function emailError(email: string, emails: string[], self: string) {
  if (email.length > 254 || /[,;:<>()[\]"\\]/.test(email) ||
      !/^[^\s@.]+(?:\.[^\s@.]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(email)) {
    return 'Email chưa đúng định dạng';
  }
  if (email === self.toLowerCase()) return 'Bạn không thể mời chính mình';
  if (emails.includes(email)) return 'Bạn đã thêm email này';
}

export function invitees(source: Commitment) {
  return source.invitations?.filter(i => i.effectiveStatus !== 'revoked') ?? [];
}

export type ParticipantEntry =
  | { key: string; kind: 'member'; member: Member }
  | { key: string; kind: 'invitation'; invitation: Invitation };

/**
 * Keeps a stable `membershipId` React key across the pending -> accepted transition
 * so an invitee row updates in-place instead of unmounting and remounting.
 */
export function participantEntries(roster: Member[], pendingInvitations: Invitation[]): ParticipantEntry[] {
  const rosterIds = new Set(roster.map(m => m.membershipId));
  return [
    ...roster.map(member => ({ key: member.membershipId, kind: 'member' as const, member })),
    ...pendingInvitations
      .filter(invitation => !rosterIds.has(invitation.membershipId))
      .map(invitation => ({ key: invitation.membershipId, kind: 'invitation' as const, invitation })),
  ];
}

export function changes(source: Commitment, next: Create): Update {
  const patch: Update = { version: source.version };
  if (next.purpose !== source.purpose) patch.purpose = next.purpose;
  if (Date.parse(next.startsAt) !== Date.parse(source.startsAt)) patch.startsAt = next.startsAt;
  if (Date.parse(next.endsAt) !== Date.parse(source.endsAt)) patch.endsAt = next.endsAt;
  if (next.color !== (source.color ?? undefined)) patch.color = next.color;
  const prev = invitees(source);
  if (prev.length !== next.inviteeEmails.length || prev.some(i => !next.inviteeEmails.includes(i.targetEmail))) {
    patch.inviteeEmails = next.inviteeEmails;
  }
  return patch;
}
