import { command } from './data';
import { availableOutcome, checkInWindow, countdown, dayLabel, emailError, initialTimes, moveStart, time } from './domain';

jest.mock('@/shared/api/client', () => ({
  createIdempotencyKey: jest.fn().mockReturnValueOnce('first').mockReturnValueOnce('next'),
}));

const start = Date.parse('2026-11-12T19:30:00+07:00');
const end = Date.parse('2026-11-12T21:00:00+07:00');

test('check-in opens five minutes before start, includes the deadline and excludes the end', () => {
  expect(checkInWindow(start, end, start - 300_001)).toBe('early');
  expect(checkInWindow(start, end, start - 300_000)).toBe('on_time');
  expect(checkInWindow(start, end, start + 300_000)).toBe('on_time');
  expect(checkInWindow(start, end, start + 300_001)).toBe('late');
  expect(checkInWindow(start, end, end - 1)).toBe('late');
  expect(checkInWindow(start, end, end)).toBe('ended');
  expect(countdown(end - start - 15 * 60_000)).toBe('1:15:00');
});

test('only a checked-in member without an outcome may report once, on the correct side of end', () => {
  const checkIn = { classification: 'late' as const, confirmedAt: '2026-11-12T19:40:00+07:00' };
  expect(availableOutcome({}, end, end)).toBeNull();
  expect(availableOutcome({ checkIn }, end, end - 1)).toBe('left_early');
  expect(availableOutcome({ checkIn }, end, end)).toBe('completed');
  expect(availableOutcome({ checkIn, outcome: { value: 'left_early', reportedAt: '2026-11-12T20:00:00+07:00' } }, end, end)).toBeNull();
});

test('moving a start retains the chosen duration, including across midnight in Vietnam', () => {
  const now = Date.parse('2026-11-12T15:20:00+07:00');
  const initial = initialTimes(now);
  expect([time(initial.start), time(initial.end)]).toEqual(['16:00', '17:30']);
  const next = moveStart({ ...initial, end: initial.end + 15 * 60_000 }, Date.parse('2026-11-12T23:30:00+07:00'));
  expect(time(next.end)).toBe('01:15');
  expect(dayLabel(next.end, now)).toBe('Thứ Sáu, 13/11');
});

test('rejects malformed, duplicate and own addresses', () => {
  const check = (email: string) => emailError(email, ['friend@example.com'], 'Me@example.com');
  expect(check('name@example')).toBe('Email chưa đúng định dạng');
  expect(check('friend@example.com')).toBe('Bạn đã thêm email này');
  expect(check('me@example.com')).toBe('Bạn không thể mời chính mình');
  expect(check('another.name+class@example.edu.vn')).toBeUndefined();
});

test('retry replays the original key and the next operation has its own key', async () => {
  const send = jest.fn(async (key: string) => key).mockRejectedValueOnce(new Error('offline'));
  const run = command(send);
  await expect(run()).rejects.toThrow('offline');
  await expect(run()).resolves.toBe('first');
  await command(send)();
  expect(send.mock.calls).toEqual([['first'], ['first'], ['next']]);
});
