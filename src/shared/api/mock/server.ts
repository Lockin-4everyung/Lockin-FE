import type { Commitment, Create, Invitation, ScheduleItem, Update } from '@/features/commitments/data';
import { sessionColors } from '@/shared/ui/theme';

const at = (day: number, time: string) => '2026-11-' + day + 'T' + time + ':00+07:00';
const offset = Date.parse(at(12, '15:20')) - Date.now();
const now = () => new Date(Date.now() + offset).toISOString();
export const user = { id: 'an', email: 'minhan.nguyen@gmail.com', displayName: 'Minh An', createdAt: now() };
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

function create({ inviteeEmails, ...fields }: Create, creator = user.displayName, cancelled = false) {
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
  } else {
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

function schedule(params: URLSearchParams) {
  const items: ScheduleItem[] = [];
  for (const record of records.values()) {
    const { id, creatorId, purpose, startsAt, endsAt, color, version, effectiveStatus, myRole } = record;
    const history = effectiveStatus === 'cancelled' || Date.parse(endsAt) <= Date.parse(now());
    const scope = params.get('scope');
    if ((scope === 'upcoming' && history) || (scope === 'history' && !history)) continue;
    if (params.has('status') && effectiveStatus !== params.get('status')) continue;
    if (!purpose.toLowerCase().includes((params.get('q') ?? '').toLowerCase())) continue;
    if (params.has('filter')) continue; // The sample has no completed sessions.
    items.push({ id, creatorId, purpose, startsAt, endsAt, displayTimezone, color, version, effectiveStatus, myRole,
      acceptedCount: effectiveStatus === 'cancelled' ? null : record.roster.length,
      attendanceState: 'pending', outcomeState: 'pending' });
  }
  items.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  if (params.get('scope') === 'history') items.reverse();
  const start = items.findIndex(i => i.id === params.get('cursor')) + 1;
  const end = start + Number(params.get('limit') ?? 50);
  return { items: items.slice(start, end), serverNow: now(), nextCursor: items[end] ? items[end - 1].id : null };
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
  if (path === '/me' && init?.method === 'GET') return reply(user);
  if (path === '/schedule') return reply(schedule(new URLSearchParams(query)));
  if (path === '/me/invitations') {
    return reply({ serverNow: now(), items: [{
      id: 'toeic', inviterName: 'Quốc Huy', purpose: 'Luyện đề TOEIC Reading', displayTimezone,
      startsAt: at(13, '20:00'), endsAt: at(13, '21:30'), expiresAt: at(13, '20:00'), status: 'pending',
    }] });
  }
  const body = JSON.parse(String(init?.body ?? '{}'));
  if (path === '/commitments' && init?.method === 'POST') return reply(create(body));
  const [, resource, id, action, invitationId, resend] = path.split('/');
  const record = records.get(id);
  if (resource !== 'commitments' || !record) return reply({ code: 'NOT_FOUND' }, 404);
  if (init?.method === 'GET') return reply({ ...record, serverNow: now() });
  if (record.myRole !== 'creator') return reply({ code: 'FORBIDDEN' }, 403);
  if (record.effectiveStatus === 'cancelled') return reply({ code: 'SESSION_CANCELLED' }, 409);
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
    Object.assign(record, fields);
    const emails = inviteeEmails ?? record.invitations!.map(i => i.targetEmail);
    record.invitations = invitations(emails, record.startsAt, record.invitations);
  } else return reply({ code: 'NOT_FOUND' }, 404);
  record.version++;
  return reply({ ...record, serverNow: now() });
}
