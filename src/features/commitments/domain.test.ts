import { command } from './data';
import { dayLabel, emailError, initialTimes, moveStart, time } from './domain';

jest.mock('@/shared/api/client', () => ({
  createIdempotencyKey: jest.fn().mockReturnValueOnce('first').mockReturnValueOnce('next'),
}));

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
