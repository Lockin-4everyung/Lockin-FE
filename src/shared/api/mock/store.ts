import NetInfo from '@react-native-community/netinfo';
import Constants from 'expo-constants';
import { mockRequest, signedOut, user } from './server';

// Only loaded by Metro in mock mode. Never send a demo token to the backend.
const base = Constants.expoConfig!.extra!.apiBaseUrl.replace(/\/+$/, '');
const originalFetch = globalThis.fetch;
// EXPO_PUBLIC_MOCK_DELAY_MS imitates a sleeping Render instance, e.g. 8000 to see the wake-up message.
const delayMs = Number(process.env.EXPO_PUBLIC_MOCK_DELAY_MS) || 0;

function wait(ms: number, signal?: AbortSignal | null) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new Error('Aborted'));
    });
  });
}

globalThis.fetch = async (url, init) => {
  const path = String(url).slice(base.length);
  if (String(url).startsWith(base) && (path === '/health' || path.startsWith('/api/v1/'))) {
    // Behave like the real backend when the emulator loses its network.
    const network = await NetInfo.fetch();
    if (network.isConnected === false) throw new TypeError('Network request failed');
    if (delayMs) await wait(delayMs, init?.signal);
    return mockRequest(path.replace(/^\/api\/v1/, ''), init);
  }
  return originalFetch(url, init);
};

let session: string | null = signedOut ? null : JSON.stringify({ user, accessToken: 'demo', refreshToken: 'demo' });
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
