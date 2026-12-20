import { isScheduleEmpty } from './domain';

test('the schedule is empty only when both loaded lists are empty', () => {
  expect(isScheduleEmpty(0, 0)).toBe(true);
  expect(isScheduleEmpty(0, 1)).toBe(false);
  expect(isScheduleEmpty(1, 0)).toBe(false);
  expect(isScheduleEmpty(undefined, 0)).toBe(false);
  expect(isScheduleEmpty(0, undefined)).toBe(false);
});
