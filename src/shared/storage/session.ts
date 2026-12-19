import * as SecureStore from 'expo-secure-store';
import type { components } from '@/shared/api/schema';
import { clearPendingInvite, savePendingInvite } from './pendingInvite';

export type Session = Pick<components['schemas']['AuthTokensDto'], 'accessToken' | 'refreshToken' | 'user'>;

const key = 'lockin.session';
type ClearedSession = { userId?: string; pendingInvite?: string };
const clearedListeners = new Set<(event: ClearedSession) => void>();
let queue: Promise<unknown> = Promise.resolve();
let generation = 0;

function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = queue.then(operation);
  queue = result.catch(() => undefined);
  return result;
}

async function read(): Promise<Session | null> {
  const value = await SecureStore.getItemAsync(key);
  return value ? JSON.parse(value) as Session : null;
}

async function write({ accessToken, refreshToken, user }: Session) {
  await SecureStore.setItemAsync(key, JSON.stringify({ accessToken, refreshToken, user }));
}

export function getSession() {
  return serialize(read);
}

export function sessionVersion() {
  return generation;
}

export function saveSession(session: Session) {
  return serialize(async () => {
    await write(session);
    generation += 1;
  });
}

export function replaceSession(expectedRefreshToken: string, session: Session) {
  return serialize(async () => {
    if ((await read())?.refreshToken !== expectedRefreshToken) return false;
    await write(session);
    return true;
  });
}

export function updateSessionUser(user: Session['user']) {
  return serialize(async () => {
    const session = await read();
    if (!session || session.user.id !== user.id) return null;
    const updated = { ...session, user };
    await write(updated);
    return updated;
  });
}

export function clearAll(expectedRefreshToken?: string, pendingInvite?: string) {
  return serialize(async () => {
    const session = await read();
    if (expectedRefreshToken && session?.refreshToken !== expectedRefreshToken) return;
    await SecureStore.deleteItemAsync(key);
    generation += 1;
    try {
      if (pendingInvite) await savePendingInvite(pendingInvite);
      else await clearPendingInvite();
    } finally {
      clearedListeners.forEach(listener => listener({ userId: session?.user.id, pendingInvite }));
    }
  });
}

export function onSessionCleared(listener: (event: ClearedSession) => void) {
  clearedListeners.add(listener);
  return () => { clearedListeners.delete(listener); };
}
