import { apiRequest, createIdempotencyKey, serverNow, warmUp } from './client';
import { clearAll, getSession, onSessionCleared, saveSession, updateSessionUser } from '../storage/session';
import type { components } from './schema';
import { requestOtp, verifyOtp } from '@/features/auth/repository';
import { signOut } from '@/features/auth/signOut';
import { readReminderSetting, writeReminderSetting } from '@/features/profile/reminderSetting';
import { normalizeUser } from '@/features/users/normalizeUser';
import { getMe, updateMe } from '@/features/users/repository';
import { getPendingInvite, savePendingInvite } from '@/shared/storage/pendingInvite';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { syncReminders } from '@/features/reminders/notifications';
import { respondToInvitation } from '@/features/invitations/repository';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: { apiBaseUrl: 'https://api.example.test' } } },
}));
jest.mock('expo-secure-store', () => {
  let value: string | null = null;
  return {
    getItemAsync: async () => value,
    setItemAsync: async (_key: string, data: string) => { value = data; },
    deleteItemAsync: async () => { value = null; },
  };
});
jest.mock('expo-crypto', () => ({
  randomUUID: () => 'ca9f5024-9cad-49cd-bf19-bb0d9ac5a961',
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-notifications', () => {
  const scheduled = new Map<string, unknown>();
  let sequence = 0;
  return {
    AndroidImportance: { HIGH: 6, NONE: 2 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
    getPermissionsAsync: async () => ({ granted: true }),
    getNotificationChannelAsync: async () => null,
    setNotificationChannelAsync: async () => undefined,
    getAllScheduledNotificationsAsync: async () => Array.from(scheduled.values()),
    scheduleNotificationAsync: async (request: object) => {
      const id = `notification-${++sequence}`;
      scheduled.set(id, { ...request, identifier: id });
      return id;
    },
    cancelScheduledNotificationAsync: async (id: string) => { scheduled.delete(id); },
    getPresentedNotificationsAsync: async () => [],
  };
});

const user = { id: 'user', email: 'student@example.test', createdAt: '2026-12-01T00:00:00Z' };
const tokens: components['schemas']['AuthTokensDto'] = {
  accessToken: 'old-access',
  refreshToken: 'old-refresh',
  expiresInSeconds: 900,
  user,
};
const refreshed = { ...tokens, accessToken: 'new-access', refreshToken: 'new-refresh' };
const mockFetch = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
const originalFetch = global.fetch;

function reply(status: number, body?: unknown, headers?: Record<string, string>): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: new Headers(headers),
    text: async () => body === undefined ? '' : JSON.stringify(body),
  } as Response;
}

beforeEach(async () => {
  await clearAll();
  mockFetch.mockReset();
  global.fetch = mockFetch;
});

afterEach(() => {
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

test('startup shares one unauthenticated health request across layout mounts', async () => {
  mockFetch.mockResolvedValue(reply(200, { status: 'ok' }));
  jest.spyOn(console, 'info').mockImplementation(() => undefined);
  await Promise.all([warmUp(), warmUp()]);
  await warmUp();
  expect(mockFetch).toHaveBeenCalledTimes(1);
  expect(mockFetch).toHaveBeenCalledWith('https://api.example.test/health', { signal: expect.anything() });
});

test('concurrent 401s share refresh and retry with the rotated token', async () => {
  await saveSession(tokens);
  let oldRequests = 0;
  let release!: () => void;
  const bothRequests = new Promise<void>(resolve => { release = resolve; });

  mockFetch.mockImplementation(async (input, init) => {
    if (String(input).endsWith('/auth/refresh')) {
      expect(JSON.parse(String(init?.body))).toEqual({ refreshToken: 'old-refresh' });
      return reply(200, refreshed);
    }
    const authorization = new Headers(init?.headers).get('Authorization');
    if (authorization === 'Bearer old-access') {
      oldRequests += 1;
      if (oldRequests === 2) release();
      await bothRequests;
      return reply(401, { code: 'AUTH_REQUIRED' });
    }
    expect(authorization).toBe('Bearer new-access');
    return reply(200, user);
  });

  await expect(Promise.all([apiRequest('/me'), apiRequest('/schedule')])).resolves.toEqual([user, user]);
  expect(mockFetch.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'))).toHaveLength(1);
  expect((await getSession())?.refreshToken).toBe('new-refresh');
});

test('retry uses the idempotency key provided by the caller', async () => {
  await saveSession(tokens);
  mockFetch.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(reply(200, user));
  const idempotencyKey = createIdempotencyKey();
  const options = { method: 'PATCH' as const, body: { displayName: 'Minh' }, idempotencyKey };

  await expect(apiRequest('/me', options)).rejects.toMatchObject({ status: 0, code: 'NETWORK' });
  await expect(apiRequest('/me', options)).resolves.toEqual(user);
  expect(mockFetch.mock.calls.map(([, init]) => new Headers(init?.headers).get('Idempotency-Key')))
    .toEqual([idempotencyKey, idempotencyKey]);
});

test('a request that outlives its timeout fails as TIMEOUT instead of offline', async () => {
  await saveSession(tokens);
  mockFetch.mockImplementationOnce((_input, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
  }));
  await expect(apiRequest('/me', { timeoutMs: 10 })).rejects.toMatchObject({ status: 0, code: 'TIMEOUT' });
});

test('server time adjusts the clock and 304 reuses cached data', async () => {
  const deviceNow = Date.parse('2026-12-19T01:00:00Z');
  jest.spyOn(Date, 'now').mockReturnValue(deviceNow);
  mockFetch.mockResolvedValueOnce(reply(200, user, {
    'X-Server-Time': '2026-12-19T01:02:00Z',
    ETag: '"version-1"',
  })).mockResolvedValueOnce(reply(304, undefined, { 'X-Server-Time': '2026-12-19T01:02:01Z' }));
  await expect(apiRequest('/me')).resolves.toEqual(user);
  expect(serverNow().getTime()).toBe(deviceNow + 120_000);
  await expect(apiRequest('/me')).resolves.toEqual(user);
  expect(new Headers(mockFetch.mock.calls[1][1]?.headers).get('If-None-Match')).toBe('"version-1"');
  expect(serverNow().getTime()).toBe(deviceNow + 121_000);
});

test('failed refresh clears the session and emits logout', async () => {
  await saveSession(tokens);
  const listener = jest.fn();
  const unsubscribe = onSessionCleared(listener);
  mockFetch.mockResolvedValueOnce(reply(401)).mockResolvedValueOnce(reply(401, { code: 'AUTH_REQUIRED' }));
  try {
    await expect(apiRequest('/me')).rejects.toMatchObject({ status: 401, code: 'AUTH_REQUIRED' });
    expect(await getSession()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
  } finally {
    unsubscribe();
  }
});

test('network error during refresh keeps the current session', async () => {
  await saveSession(tokens);
  const listener = jest.fn();
  const unsubscribe = onSessionCleared(listener);
  mockFetch.mockResolvedValueOnce(reply(401)).mockRejectedValueOnce(new Error('offline'));
  try {
    await expect(apiRequest('/me')).rejects.toMatchObject({ code: 'NETWORK' });
    expect(await getSession()).toMatchObject({ accessToken: 'old-access', refreshToken: 'old-refresh' });
    expect(listener).not.toHaveBeenCalled();
  } finally {
    unsubscribe();
  }
});

test('OTP request and verify, then name/profile update and session persistence', async () => {
  const profile = { ...user, displayName: 'Minh An' };
  mockFetch
    .mockResolvedValueOnce(reply(200, { message: 'sent', expiresInSeconds: 600 }))
    .mockResolvedValueOnce(reply(401, { code: 'INVALID_OTP' }))
    .mockResolvedValueOnce(reply(200, { ...tokens, user: { ...user, displayName: null } }))
    .mockResolvedValueOnce(reply(200, profile))
    .mockResolvedValueOnce(reply(200, profile));
  await requestOtp({ email: user.email });
  await expect(verifyOtp({ email: user.email, code: '000000' })).rejects.toMatchObject({ code: 'INVALID_OTP' });
  const verified = await verifyOtp({ email: user.email, code: '123456' });
  await saveSession(verified);
  expect(normalizeUser(verified.user).displayName).toBeNull();
  expect(await getSession()).toMatchObject({ accessToken: tokens.accessToken });
  const updated = await updateMe({ displayName: 'Minh An' }, createIdempotencyKey());
  await updateSessionUser(updated);
  expect(normalizeUser(updated).displayName).toBe('Minh An');
  await expect(getMe()).resolves.toEqual(profile);
  expect((await getSession())?.user).toEqual(profile);
  expect(mockFetch.mock.calls.map(([url]) => new URL(String(url)).pathname))
    .toEqual(['/api/v1/auth/otp/request', '/api/v1/auth/otp/verify', '/api/v1/auth/otp/verify', '/api/v1/me', '/api/v1/me']);
});

test('local logout works offline, clears pending invite and keeps user-scoped reminder preferences', async () => {
  await saveSession(tokens);
  await savePendingInvite('mock-invite');
  expect(await getPendingInvite()).toBe('mock-invite');
  expect(await AsyncStorage.getItem('lockin.pending-invite')).toBe('mock-invite');
  expect(await readReminderSetting(user.id)).toBe(true);
  await writeReminderSetting(user.id, false);
  expect(await readReminderSetting('another-user')).toBe(true);

  mockFetch.mockRejectedValueOnce(new Error('offline'));
  await signOut();
  expect(mockFetch.mock.calls[0][0]).toContain('/auth/logout');
  expect(await getSession()).toBeNull();
  expect(await getPendingInvite()).toBeNull();
  expect(await AsyncStorage.getItem('lockin.pending-invite')).toBeNull();
  expect(await readReminderSetting(user.id)).toBe(false);
});

test('switching account clears session but preserves the invite to reopen after login', async () => {
  await saveSession(tokens);
  mockFetch.mockResolvedValueOnce(reply(200, { loggedOut: true }));
  const listener = jest.fn();
  const unsubscribe = onSessionCleared(listener);
  try {
    await signOut('switch-invite');
    expect(await getSession()).toBeNull();
    expect(await getPendingInvite()).toBe('switch-invite');
    expect(await AsyncStorage.getItem('lockin.pending-invite')).toBe('switch-invite');
    expect(listener).toHaveBeenCalledWith({ userId: user.id, pendingInvite: 'switch-invite' });
  } finally {
    unsubscribe();
  }
});

test('reminder sync avoids duplicates, reschedules time changes and cancels when disabled', async () => {
  await saveSession(tokens);
  await writeReminderSetting(user.id, true);
  const item = {
    id: 'commitment-1', purpose: 'Ôn Giải tích', startsAt: new Date(serverNow().getTime() + 3_600_000).toISOString(),
    myRole: 'creator' as const, cancelled: false,
  };
  await syncReminders([item]);
  const first = await Notifications.getAllScheduledNotificationsAsync();
  expect(first).toHaveLength(1);
  expect(await AsyncStorage.getItem('lockin.notifications.' + user.id)).toBe(JSON.stringify({ [item.id]: first[0].identifier }));
  await syncReminders([item]);
  expect((await Notifications.getAllScheduledNotificationsAsync())[0].identifier).toBe(first[0].identifier);
  const updated = { ...item, startsAt: new Date(serverNow().getTime() + 7_200_000).toISOString() };
  await syncReminders([updated]);
  const second = await Notifications.getAllScheduledNotificationsAsync();
  expect(second).toHaveLength(1);
  expect(second[0].identifier).not.toBe(first[0].identifier);
  await writeReminderSetting(user.id, false);
  await syncReminders([updated]);
  expect(await Notifications.getAllScheduledNotificationsAsync()).toHaveLength(0);
});

test('invitation response retry uses the caller key and action', async () => {
  await saveSession(tokens);
  const key = createIdempotencyKey();
  mockFetch.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(reply(200, { response: 'accepted' }));
  await expect(respondToInvitation('token', 'accept', key)).rejects.toMatchObject({ code: 'NETWORK' });
  await expect(respondToInvitation('token', 'accept', key)).resolves.toMatchObject({ response: 'accepted' });
  for (const [, init] of mockFetch.mock.calls) {
    expect(new Headers(init?.headers).get('Idempotency-Key')).toBe(key);
    expect(JSON.parse(String(init?.body))).toEqual({ action: 'accept' });
  }
});
