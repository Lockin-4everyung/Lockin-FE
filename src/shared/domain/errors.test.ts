import { errorKind, loadErrorText, requestErrorMessage, retryable } from './errors';

const error = (status: number, code: string) => ({ status, code });

test('groups API errors by the action the screen should offer', () => {
  expect(errorKind(error(0, 'NETWORK'))).toBe('offline');
  expect(errorKind(error(0, 'TIMEOUT'))).toBe('server');
  expect(errorKind(error(503, 'SERVICE_UNAVAILABLE'))).toBe('server');
  expect(errorKind(error(502, 'INTERNAL_ERROR'))).toBe('server');
  expect(errorKind(error(404, 'NOT_FOUND'))).toBe('notFound');
  expect(errorKind(error(403, 'FORBIDDEN'))).toBe('notFound');
  expect(errorKind(error(401, 'AUTH_REQUIRED'))).toBe('auth');
  expect(errorKind(error(409, 'VERSION_CONFLICT'))).toBe('other');
  expect(errorKind(new Error('boom'))).toBe('other');
  expect(errorKind(undefined)).toBe('other');
});

test('only offline and server failures are retried with the same request', () => {
  expect(retryable(error(0, 'NETWORK'))).toBe(true);
  expect(retryable(error(500, 'INTERNAL_ERROR'))).toBe(true);
  expect(retryable(error(409, 'WINDOW_CLOSED'))).toBe(false);
  expect(retryable(error(404, 'NOT_FOUND'))).toBe(false);
});

test('server failures read as a busy server', () => {
  expect(requestErrorMessage(error(500, 'INTERNAL_ERROR'))).toBe('Máy chủ đang bận, thử lại sau');
  expect(requestErrorMessage(error(0, 'TIMEOUT'))).toBe('Máy chủ đang bận, thử lại sau');
  expect(requestErrorMessage(error(400, 'VALIDATION_ERROR'))).toBe('Kiểm tra lại thông tin nhé');
  expect(loadErrorText(error(500, 'INTERNAL_ERROR'), true)).toMatchObject({ kind: 'offline', title: 'Không tải được' });
  expect(loadErrorText(error(503, 'SERVICE_UNAVAILABLE')).title).toBe('Máy chủ đang bận, thử lại sau');
});
