import type { components } from './schema';

type ErrorDto = components['schemas']['ApiErrorDto'];

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let offsetMs = 0;

export function serverNow() {
  return new Date(Date.now() + offsetMs);
}

export async function fetchJson(url: string, init?: RequestInit, timeoutMs = 60_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const raw = await response.text();
    let body: unknown;
    if (raw) {
      try {
        body = JSON.parse(raw);
      } catch {
        body = raw;
      }
    }
    const time = response.headers.get('X-Server-Time') ?? (body as { serverNow?: string } | undefined)?.serverNow;
    const timestamp = time ? Date.parse(time) : NaN;
    if (Number.isFinite(timestamp)) offsetMs = timestamp - Date.now();
    return { response, body };
  } catch {
    // An abort here means the server did not answer in time, e.g. a sleeping Render instance.
    if (controller.signal.aborted) throw new ApiError(0, 'TIMEOUT', 'Server did not respond in time');
    throw new ApiError(0, 'NETWORK', 'Network request failed');
  } finally {
    clearTimeout(timer);
  }
}

export function responseError(response: Response, body: unknown) {
  const dto = body as Partial<ErrorDto> | undefined;
  const message = Array.isArray(dto?.message) ? dto.message.join('\n') : dto?.message;
  return new ApiError(
    response.status,
    dto?.code ?? (response.status === 401 ? 'AUTH_REQUIRED' : 'INTERNAL_ERROR'),
    typeof message === 'string' ? message : response.statusText || 'Request failed',
    dto?.requestId ?? response.headers.get('X-Request-Id') ?? undefined,
  );
}
