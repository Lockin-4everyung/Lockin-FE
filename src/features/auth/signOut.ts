import { clearAll } from '@/shared/storage/session';
import { logout } from './repository';

export async function signOut() {
  try {
    await logout();
  } catch {
    // Local sign-out must work even while the device is offline.
  } finally {
    await clearAll();
  }
}
