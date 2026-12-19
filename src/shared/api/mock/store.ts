import Constants from 'expo-constants';
import { mockRequest, user } from './server';

// Only loaded by Metro in mock mode. Never send a demo token to the backend.
const base = Constants.expoConfig!.extra!.apiBaseUrl.replace(/\/+$/, '');
const originalFetch = globalThis.fetch;
globalThis.fetch = (url, init) => {
  const path = String(url).slice(base.length);
  if (String(url).startsWith(base) && (path === '/health' || path.startsWith('/api/v1/'))) {
    return Promise.resolve(mockRequest(path.replace(/^\/api\/v1/, ''), init));
  }
  return originalFetch(url, init);
};

let session: string | null = JSON.stringify({ user, accessToken: 'demo', refreshToken: 'demo' });
export async function getItemAsync() { return session; }
export async function setItemAsync(key: string, value: string) { session = value; }
export async function deleteItemAsync() { session = null; }

// A real pending link must not send the demo user through onboarding.
let pending: string | null = null;
export default {
  async getItem() { return pending; },
  async setItem(key: string, value: string) { pending = value; },
  async removeItem() { pending = null; },
};
