import { apiRequest, refreshSession } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

type Dto = components['schemas'];

export function requestOtp(body: Dto['RequestOtpDto']) {
  return apiRequest<Dto['OtpRequestedDto']>('/auth/otp/request', { method: 'POST', body });
}

export function verifyOtp(body: Dto['VerifyOtpDto']) {
  return apiRequest<Dto['AuthTokensDto']>('/auth/otp/verify', { method: 'POST', body });
}

export function refresh() {
  return refreshSession();
}

export function logout() {
  return apiRequest<Dto['LogoutResponseDto']>('/auth/logout', { method: 'POST' });
}
