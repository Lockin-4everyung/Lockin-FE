const serverBusy = 'Máy chủ đang bận, thử lại sau';

const messages: Record<string, string> = {
  AUTH_REQUIRED: 'Bạn cần đăng nhập lại',
  INVALID_OTP: 'Mã chưa đúng',
  OTP_RATE_LIMITED: 'Thử lại sau ít phút',
  RATE_LIMITED: 'Thử lại sau ít phút',
  FORBIDDEN: 'Bạn không có quyền thực hiện',
  NOT_FOUND: 'Không tìm thấy',
  INVITE_UNAVAILABLE: 'Không mở được lời mời này',
  WINDOW_CLOSED: 'Đã hết giờ điểm danh',
  SESSION_CANCELLED: 'Buổi học đã hủy',
  VERSION_CONFLICT: 'Buổi học vừa được sửa, tải lại rồi thử nhé',
  REQUEST_CONFLICT: 'Yêu cầu đã thay đổi, tải lại rồi thử nhé',
  VALIDATION_ERROR: 'Kiểm tra lại thông tin nhé',
  COOLDOWN_ACTIVE: 'Đợi một phút rồi gửi lại',
  SERVICE_UNAVAILABLE: serverBusy,
  TIMEOUT: serverBusy,
  INTERNAL_ERROR: 'Có lỗi, thử lại nhé',
  NETWORK: 'Gửi không được. Kiểm tra kết nối rồi thử lại.',
};

export function errorMessage(code: string) {
  return Object.hasOwn(messages, code) ? messages[code] : 'Có lỗi, thử lại nhé';
}

function parts(error: unknown) {
  const value = typeof error === 'object' && error !== null ? error as { status?: unknown; code?: unknown } : {};
  return {
    status: typeof value.status === 'number' ? value.status : 0,
    code: typeof value.code === 'string' ? value.code : '',
  };
}

export type ErrorKind = 'offline' | 'server' | 'notFound' | 'auth' | 'other';

/** Groups API errors by what the screen should offer: retry later, go back, or sign in again. */
export function errorKind(error: unknown): ErrorKind {
  const { status, code } = parts(error);
  if (code === 'NETWORK') return 'offline';
  if (code === 'TIMEOUT' || code === 'SERVICE_UNAVAILABLE' || status >= 500) return 'server';
  if (code === 'NOT_FOUND' || code === 'FORBIDDEN' || status === 403 || status === 404) return 'notFound';
  if (code === 'AUTH_REQUIRED' || status === 401) return 'auth';
  return 'other';
}

/** A write that failed this way can be sent again with the same Idempotency-Key. */
export function retryable(error: unknown) {
  const kind = errorKind(error);
  return kind === 'offline' || kind === 'server';
}

export function requestErrorMessage(error: unknown) {
  if (errorKind(error) === 'server') return serverBusy;
  return errorMessage(parts(error).code);
}

export function loadErrorText(error: unknown, offline = false) {
  const kind = offline ? 'offline' : errorKind(error);
  if (kind === 'offline') return { kind, title: 'Không tải được', description: 'Không có mạng. Kiểm tra kết nối rồi thử lại.' };
  if (kind === 'server') {
    return { kind, title: serverBusy, description: 'Máy chủ có thể đang khởi động, chờ một chút rồi thử lại.' };
  }
  return { kind, title: 'Không tải được', description: requestErrorMessage(error) };
}
