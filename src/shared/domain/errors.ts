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
  SERVICE_UNAVAILABLE: 'Dịch vụ đang bận, thử lại sau nhé',
  INTERNAL_ERROR: 'Có lỗi, thử lại nhé',
  NETWORK: 'Gửi không được. Kiểm tra kết nối rồi thử lại.',
};

export function errorMessage(code: string) {
  return Object.hasOwn(messages, code) ? messages[code] : 'Có lỗi, thử lại nhé';
}

export function requestErrorMessage(error: unknown) {
  return errorMessage(typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
    ? error.code : '');
}
