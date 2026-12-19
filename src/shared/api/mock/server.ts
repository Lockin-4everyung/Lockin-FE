import type { Commitment, Create, Invitation, ScheduleItem, Update } from '@/features/commitments/data';
import { availableOutcome, checkInWindow } from '@/features/commitments/domain';
import { sessionColors } from '@/shared/ui/theme';

const at = (day: number, time: string) => '2026-11-' + day + 'T' + time + ':00+07:00';
const configured = Date.parse(process.env.EXPO_PUBLIC_MOCK_NOW ?? '');
const initial = Number.isFinite(configured) ? configured : Date.parse(at(12, '15:20'));
const offset = initial - Date.now();
const now = () => new Date(Date.now() + offset).toISOString();
export const user = { id: 'an', email: 'minhan.nguyen@gmail.com', displayName: 'Minh An', createdAt: now() };
// EXPO_PUBLIC_MOCK_SIGNED_OUT=1 starts like a first install: no session and a profile without a name yet.
export const signedOut = process.env.EXPO_PUBLIC_MOCK_SIGNED_OUT === '1';
let named = !signedOut;
const profile = () => ({ ...user, displayName: named ? user.displayName : null });
const friends = ['baongoc.tran@gmail.com', 'khanhlinh.le@gmail.com', 'quochuy.pham@gmail.com'];
const records = new Map<string, Commitment>();
const receipts = new Map<string, string>();
let sequence = 0;

function invitations(emails: string[], expiresAt: string, previous: Invitation[] = []): Invitation[] {
  return emails.map(targetEmail => {
    const existing = previous.find(i => i.targetEmail === targetEmail);
    if (existing) return { ...existing, expiresAt };
    const id = String(++sequence);
    return { id, membershipId: id, targetEmail, effectiveStatus: 'pending', emailSentAt: now(), expiresAt };
  });
}

function create({ inviteeEmails, ...fields }: Create, creator = user.displayName, cancelled = false, accepted = true) {
  const id = String(++sequence);
  const mine = creator === user.displayName;
  const creatorId = mine ? user.id : creator;
  const record: Commitment = {
    ...fields, id, creatorId, version: 1, createdAt: now(), serverNow: now(),
    myRole: mine ? 'creator' : 'invitee', effectiveStatus: cancelled ? 'cancelled' : 'scheduled',
    roster: [{ userId: creatorId, membershipId: creatorId, displayName: creator, role: 'creator' }],
  };
  if (mine) {
    record.invitations = invitations(inviteeEmails, fields.startsAt);
    record.inviteUrl = 'lockin://invite/demo-' + id;
  } else if (accepted) {
    record.roster.push({ userId: user.id, membershipId: user.id, displayName: user.displayName, role: 'invitee' });
  }
  records.set(id, record);
  return record;
}

const samples: [number, string, string, string, keyof typeof sessionColors, string?, boolean?][] = [
  [12, '19:30', '21:00', 'Ôn Giải tích 2 – chương 3', 'blue'],
  [14, '14:00', '16:00', 'Làm bài tập lớn Mạng máy tính', 'green', 'Khánh Linh'],
  [14, '19:00', '20:30', 'Đọc trước Xác suất thống kê', 'purple', 'Quốc Huy', true],
  [16, '20:00', '22:00', 'Ôn tập cuối kỳ Kỹ thuật lập trình và Cấu trúc dữ liệu – giải đề 2024', 'orange'],
  [18, '18:00', '19:30', 'Làm lab Hệ điều hành', 'pink'],
  [20, '14:00', '15:30', 'Ôn Vật lý 2 – điện từ', 'red', 'Bảo Ngọc'],
  [20, '19:30', '21:00', 'Học nhóm Tiếng Anh 3', 'teal'],
];
const displayTimezone = 'Asia/Ho_Chi_Minh';
for (const [day, start, end, purpose, color, creator, cancelled] of samples) {
  create({ purpose, startsAt: at(day, start), endsAt: at(day, end), displayTimezone,
    color: sessionColors[color], inviteeEmails: friends }, creator, cancelled);
}

// Khánh Linh moved this session, so Minh An can still say she cannot come.
const moved = [...records.values()].find(r => r.purpose === 'Làm bài tập lớn Mạng máy tính')!;
moved.scheduleChangedAt = at(12, '09:00');

const incoming = create({ purpose: 'Luyện đề TOEIC Reading', startsAt: at(13, '20:00'), endsAt: at(13, '21:30'),
  displayTimezone, color: sessionColors.purple, inviteeEmails: [] }, 'Quốc Huy', false, false);
let pendingIncoming = true;
const hasPendingInvite = () => pendingIncoming && Date.parse(now()) < Date.parse(incoming.startsAt);

for (const [day, purpose, value] of [[10, 'Ôn Giải tích 2 – chương 2', 'completed'], [11, 'Bài tập Vật lý', 'left_early']] as const) {
  const record = create({ purpose, startsAt: at(day, '19:00'), endsAt: at(day, '20:00'), displayTimezone,
    color: sessionColors.blue, inviteeEmails: [] });
  record.roster[0].checkIn = { classification: 'on_time', confirmedAt: at(day, '18:58') };
  record.roster[0].outcome = { value, reportedAt: at(day, value === 'completed' ? '20:00' : '19:30') };
}

const main = records.get('1')!;
if (initial >= Date.parse(at(12, '15:40'))) {
  const [ngoc, linh, huy] = main.invitations!;
  ngoc.effectiveStatus = linh.effectiveStatus = 'accepted';
  huy.effectiveStatus = 'declined';
  main.roster.push(
    { membershipId: ngoc.membershipId, userId: 'ngoc', displayName: 'Bảo Ngọc', role: 'invitee' },
    { membershipId: linh.membershipId, userId: 'linh', displayName: 'Khánh Linh', role: 'invitee' },
  );
  // Earlier starts leave Minh An unchecked for the on-time and late demo flows.
  if (initial >= Date.parse(at(12, '19:45'))) {
    main.roster[0].checkIn = { classification: 'on_time', confirmedAt: at(12, '19:28') };
  }
}

function refresh(record: Commitment, timestamp: number) {
  if (record.effectiveStatus === 'cancelled') return;
  const start = Date.parse(record.startsAt);
  const end = Date.parse(record.endsAt);
  record.effectiveStatus = timestamp < start ? 'scheduled' : timestamp < end ? 'active' : 'ended';
  if (timestamp >= start) {
    for (const invite of record.invitations ?? []) {
      if (invite.effectiveStatus === 'pending') invite.effectiveStatus = 'expired';
    }
  }
  if (record !== main || record.version !== 1) return;
  for (const member of record.roster) {
    if (member.userId === 'ngoc' && timestamp >= Date.parse(at(12, '19:31'))) {
      member.checkIn = { classification: 'on_time', confirmedAt: at(12, '19:31') };
      if (timestamp >= end) member.outcome = { value: 'completed', reportedAt: at(12, '21:00') };
    }
    if (member.userId === 'linh' && timestamp >= Date.parse(at(12, '19:42'))) {
      member.checkIn = { classification: 'late', confirmedAt: at(12, '19:42') };
    }
  }
}

function schedule(params: URLSearchParams) {
  const items: ScheduleItem[] = [];
  const timestamp = Date.parse(now());
  for (const record of records.values()) {
    const me = record.roster.find(m => m.userId === user.id);
    if (!me) continue;
    refresh(record, timestamp);
    const { id, creatorId, purpose, startsAt, endsAt, color, version, effectiveStatus, myRole } = record;
    const history = effectiveStatus === 'cancelled' || effectiveStatus === 'ended';
    const scope = params.get('scope');
    if ((scope === 'upcoming' && history) || (scope === 'history' && !history)) continue;
    if (params.has('status') && effectiveStatus !== params.get('status')) continue;
    if (!purpose.toLowerCase().includes((params.get('q') ?? '').toLowerCase())) continue;
    const ended = effectiveStatus === 'ended';
    const attendanceState = me.checkIn ? 'confirmed' : ended ? 'not_confirmed' : 'pending';
    const outcomeState = me.outcome?.value ?? (ended ? 'unconfirmed' : 'pending');
    const filter = params.get('filter');
    if (filter && filter !== attendanceState && filter !== outcomeState) continue;
    items.push({ id, creatorId, purpose, startsAt, endsAt, displayTimezone, color, version, effectiveStatus, myRole,
      acceptedCount: effectiveStatus === 'cancelled' ? null : record.roster.length,
      myCheckIn: me.checkIn, myOutcome: me.outcome, attendanceState, outcomeState });
  }
  items.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  if (params.get('scope') === 'history') items.reverse();
  const start = items.findIndex(i => i.id === params.get('cursor')) + 1;
  const end = start + Number(params.get('limit') ?? 50);
  return { items: items.slice(start, end), serverNow: now(), nextCursor: items[end] ? items[end - 1].id : null };
}

// No email is sent. Any six-digit code signs in, except 000000, which shows the wrong-code error.
function auth(path: string, body: { email?: string; code?: string }, reply: (body: unknown, status?: number) => Response) {
  const tokens = () => ({ accessToken: 'demo', refreshToken: 'demo', expiresInSeconds: 900, user: profile() });
  if (path === '/auth/otp/request') return reply({ message: 'Code sent', expiresInSeconds: 600 });
  if (path === '/auth/otp/verify') {
    if (!/^\d{6}$/.test(body.code ?? '') || body.code === '000000') return reply({ code: 'INVALID_OTP' }, 400);
    if (body.email) user.email = body.email.trim().toLowerCase();
    return reply(tokens());
  }
  if (path === '/auth/refresh') return reply(tokens());
  if (path === '/auth/logout') return reply({ loggedOut: true });
  return reply({ code: 'NOT_FOUND' }, 404);
}

export function mockRequest(url: string, init?: RequestInit) {
  const [path, query] = url.split('?');
  const key = new Headers(init?.headers).get('Idempotency-Key');
  const headers = { 'X-Server-Time': now(), 'Content-Type': 'application/json' };
  function reply(body: unknown, status = 200) {
    const json = JSON.stringify(body);
    if (key && status === 200) receipts.set(key, json);
    return new Response(json, { status, headers });
  }
  if (key && receipts.has(key)) return new Response(receipts.get(key), { headers });
  if (path === '/health') return reply({ status: 'ok' });
  if (path === '/me' && init?.method === 'GET') return reply(profile());
  if (path === '/me' && init?.method === 'PATCH') {
    const displayName = String(JSON.parse(String(init.body ?? '{}')).displayName ?? '').trim();
    if (!displayName || displayName.length > 50) return reply({ code: 'VALIDATION_ERROR' }, 400);
    user.displayName = displayName;
    named = true;
    for (const record of records.values()) {
      for (const member of record.roster) if (member.userId === user.id) member.displayName = displayName;
    }
    return reply(profile());
  }
  if (path.startsWith('/auth/')) return auth(path, JSON.parse(String(init?.body ?? '{}')), reply);
  if (path === '/schedule') return reply(schedule(new URLSearchParams(query)));
  const { purpose, startsAt, endsAt } = incoming;
  const preview = { inviterName: incoming.creatorId, purpose, startsAt, endsAt, displayTimezone };
  if (path === '/me/invitations') {
    return reply({ serverNow: now(), items: hasPendingInvite() ? [{
      ...preview, id: incoming.id, expiresAt: startsAt, status: 'pending',
    }] : [] });
  }
  const body = JSON.parse(String(init?.body ?? '{}'));
  if (path.startsWith('/invitations/by-token/')) {
    if (hasPendingInvite()) {
      if (path === '/invitations/by-token/toeic' && init?.method === 'GET') {
        return reply({ ...preview, policy: { respondBefore: startsAt } });
      }
      if (path === '/invitations/by-token/toeic/respond' && init?.method === 'POST') {
        const { action } = body;
        if (action !== 'accept' && action !== 'decline') return reply({ code: 'VALIDATION_ERROR' }, 400);
        if (action === 'accept') incoming.roster.push({
          userId: user.id, membershipId: user.id, displayName: user.displayName, role: 'invitee', respondedAt: now(),
        });
        pendingIncoming = false;
        return reply({ commitmentId: incoming.id, response: action === 'accept' ? 'accepted' : 'declined', respondedAt: now() });
      }
    }
    return reply({ code: 'INVITE_UNAVAILABLE' }, 404);
  }
  if (path === '/commitments' && init?.method === 'POST') return reply(create(body));
  const [, resource, id, action, invitationId, resend] = path.split('/');
  const record = records.get(id);
  if (resource !== 'commitments' || !record?.roster.some(member => member.userId === user.id)) return reply({ code: 'NOT_FOUND' }, 404);
  const timestamp = Date.parse(headers['X-Server-Time']);
  refresh(record, timestamp);
  if (init?.method === 'GET') return reply({ ...record, serverNow: now() });
  if (record.effectiveStatus === 'cancelled') return reply({ code: 'SESSION_CANCELLED' }, 409);
  if (init?.method === 'POST' && action === 'withdraw') {
    const me = record.roster.find(m => m.userId === user.id);
    if (record.myRole === 'creator' || !me) return reply({ code: 'FORBIDDEN' }, 403);
    if (!record.scheduleChangedAt || timestamp >= Date.parse(record.startsAt)) return reply({ code: 'WINDOW_CLOSED' }, 409);
    record.roster = record.roster.filter(m => m !== me);
    return reply({ commitmentId: record.id, response: 'declined', respondedAt: now() });
  }
  if (init?.method === 'POST' && (action === 'check-in' || action === 'outcome')) {
    const me = record.roster.find(m => m.userId === user.id);
    if (!me) return reply({ code: 'NOT_FOUND' }, 404);
    const end = Date.parse(record.endsAt);
    if (action === 'check-in') {
      if (me.checkIn) return reply(me.checkIn);
      const classification = checkInWindow(Date.parse(record.startsAt), end, timestamp);
      if (classification === 'early' || classification === 'ended') return reply({ code: 'WINDOW_CLOSED' }, 409);
      me.checkIn = { classification, confirmedAt: headers['X-Server-Time'] };
      return reply(me.checkIn);
    }
    if (body.value !== 'completed' && body.value !== 'left_early') return reply({ code: 'VALIDATION_ERROR' }, 400);
    if (me.outcome) return me.outcome.value === body.value ? reply(me.outcome) : reply({ code: 'REQUEST_CONFLICT' }, 409);
    if (availableOutcome(me, end, timestamp) !== body.value) return reply({ code: 'WINDOW_CLOSED' }, 409);
    me.outcome = { value: body.value, reportedAt: headers['X-Server-Time'] };
    return reply(me.outcome);
  }
  if (record.myRole !== 'creator') return reply({ code: 'FORBIDDEN' }, 403);
  if (action === 'invitations' && resend === 'resend') {
    const invite = record.invitations?.find(i => i.id === invitationId);
    if (!invite) return reply({ code: 'NOT_FOUND' }, 404);
    const last = invite.lastResentAt ?? invite.emailSentAt;
    if (last && Date.parse(now()) - Date.parse(last) < 60_000) {
      return reply({ code: 'COOLDOWN_ACTIVE' }, 409);
    }
    invite.lastResentAt = now();
    return reply({ sent: true });
  }
  if (Date.parse(record.startsAt) - Date.parse(now()) <= 300_000) return reply({ code: 'WINDOW_CLOSED' }, 409);
  if (action === 'cancel') {
    record.effectiveStatus = 'cancelled';
    record.cancelledAt = now();
    record.inviteUrl = null;
    record.invitations?.forEach(i => { i.effectiveStatus = 'revoked'; });
  } else if (init?.method === 'PATCH') {
    const { version, inviteeEmails, ...fields }: Update = body;
    if (version !== record.version) return reply({ code: 'VERSION_CONFLICT' }, 409);
    if ((fields.startsAt && fields.startsAt !== record.startsAt) || (fields.endsAt && fields.endsAt !== record.endsAt)) {
      record.scheduleChangedAt = now();
    }
    Object.assign(record, fields);
    const emails = inviteeEmails ?? record.invitations!.map(i => i.targetEmail);
    record.invitations = invitations(emails, record.startsAt, record.invitations);
    record.roster = record.roster.filter(m => m.role === 'creator' ||
      record.invitations?.some(i => i.membershipId === m.membershipId));
  } else return reply({ code: 'NOT_FOUND' }, 404);
  record.version++;
  return reply({ ...record, serverNow: now() });
}
