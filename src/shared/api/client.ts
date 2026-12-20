import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import {
  clearAll,
  getSession,
  onSessionCleared,
  replaceSession,
  sessionVersion,
  type Session,
} from '@/shared/storage/session';
import type { components } from './schema';
import { ApiError, fetchJson, responseError } from './transport';

export { ApiError, serverNow } from './transport';
export const createIdempotencyKey = randomUUID;

const baseUrl = (Constants.expoConfig?.extra?.apiBaseUrl as string).replace(/\/+$/, '');
const apiUrl = baseUrl + '/api/v1';
const publicPaths = ['/auth/otp/request', '/auth/otp/verify', '/auth/refresh'];
const etagCache = new Map<string, { etag: string; data: unknown; version: number }>();
onSessionCleared(() => etagCache.clear());

type AuthTokens = components['schemas']['AuthTokensDto'];
type Options = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT';
  body?: unknown;
  idempotencyKey?: string;
  timeoutMs?: number;
};

function authRequired() {
  return new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
}

let refreshFlight: { version: number; promise: Promise<Session> } | undefined;

export function refreshSession(expectedVersion = sessionVersion(), failedAccessToken?: string): Promise<Session> {
  if (refreshFlight?.version === expectedVersion) return refreshFlight.promise;

  const promise = (async () => {
    const session = await getSession();
    if (!session || expectedVersion !== sessionVersion()) throw authRequired();
    if (failedAccessToken && session.accessToken !== failedAccessToken) return session;
    const { response, body } = await fetchJson(apiUrl + '/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) await clearAll(session.refreshToken);
      throw responseError(response, body);
    }
    const tokens = body as AuthTokens;
    if (!tokens?.accessToken || !tokens.refreshToken || !tokens.user) {
      throw new ApiError(response.status, 'INTERNAL_ERROR', 'Invalid refresh response');
    }
    if (!await replaceSession(session.refreshToken, tokens)) throw authRequired();
    return tokens;
  })().finally(() => {
    if (refreshFlight?.promise === promise) refreshFlight = undefined;
  });

  refreshFlight = { version: expectedVersion, promise };
  return promise;
}

export async function apiRequest<T>(path: string, options: Options = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const isPublic = publicPaths.includes(path);
  if ((method === 'POST' || method === 'PATCH') && !path.startsWith('/auth/') && !options.idempotencyKey) {
    throw new Error('Idempotency-Key is required for write requests');
  }

  const version = sessionVersion();
  const session = isPublic ? null : await getSession();
  const url = apiUrl + path;

  async function send(activeSession: Session | null, retried = false): Promise<T> {
    if (!isPublic && version !== sessionVersion()) throw authRequired();
    const headers = new Headers({ Accept: 'application/json' });
    if (activeSession) headers.set('Authorization', 'Bearer ' + activeSession.accessToken);
    if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey);
    const body = path === '/auth/logout' && activeSession
      ? { refreshToken: activeSession.refreshToken }
      : options.body;
    if (body !== undefined) headers.set('Content-Type', 'application/json');

    const cached = method === 'GET' ? etagCache.get(url) : undefined;
    const entry = cached?.version === version ? cached : undefined;
    if (entry) headers.set('If-None-Match', entry.etag);

    const result = await fetchJson(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }, options.timeoutMs);

    if (!isPublic && version !== sessionVersion()) throw authRequired();
    if (result.response.status === 401 && !isPublic && !retried) {
      if (!activeSession) throw responseError(result.response, result.body);
      const updated = await refreshSession(version, activeSession.accessToken);
      return send(updated, true);
    }
    if (result.response.status === 304 && entry) return entry.data as T;
    if (!result.response.ok) throw responseError(result.response, result.body);

    if (method === 'GET') {
      const etag = result.response.headers.get('ETag');
      if (etag) etagCache.set(url, { etag, data: result.body, version });
      else etagCache.delete(url);
    }
    return result.body as T;
  }

  return send(session);
}

let startupHealth: Promise<void> | undefined;

export function warmUp() {
  return startupHealth ??= fetchJson(baseUrl + '/health').then(({ response, body }) => {
    if (!response.ok) throw responseError(response, body);
    console.info('GET /health', response.status);
  });
}
