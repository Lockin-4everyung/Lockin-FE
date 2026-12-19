import { apiRequest, createIdempotencyKey, serverNow } from './client';
import { clearAll, getSession, onSessionCleared, saveSession } from '../storage/session';
import type { components } from './schema';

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
