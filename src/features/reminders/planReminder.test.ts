import { planReminder, type ReminderItem } from './planReminder';

const item: ReminderItem = {
  id: 'session-1',
  purpose: 'Ôn Giải tích',
  startsAt: '2026-12-20T12:30:00.000Z',
  myRole: 'invitee',
  response: 'accepted',
  cancelled: false,
};
const target = Date.parse('2026-12-20T12:20:00.000Z');

test('accepted and creator sessions are scheduled ten minutes before start in VN time', () => {
  expect(planReminder(item, target - 1)).toMatchObject({
    target,
    body: 'Ôn Giải tích bắt đầu lúc 19:30',
  });
  expect(planReminder({ ...item, myRole: 'creator', response: null }, target - 1)?.target).toBe(target);
});

test('cancelled, unaccepted and too-late sessions have no reminder', () => {
  expect(planReminder({ ...item, cancelled: true }, target - 1)).toBeNull();
  expect(planReminder({ ...item, response: 'pending' }, target - 1)).toBeNull();
  expect(planReminder(item, target)).toBeNull();
  expect(planReminder({ ...item, startsAt: 'invalid' }, target - 1)).toBeNull();
});
