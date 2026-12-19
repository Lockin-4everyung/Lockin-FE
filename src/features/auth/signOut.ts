import { clearAll, getSession } from '@/shared/storage/session';
import { cancelAllReminders } from '@/features/reminders/notifications';
import { logout } from './repository';

export async function signOut(pendingInvite?: string) {
  const userId = (await getSession())?.user.id;
  try {
    await logout();
  } catch {
    // Local sign-out must work even while the device is offline.
  } finally {
    try {
      await clearAll(undefined, pendingInvite);
    } finally {
      if (userId) await cancelAllReminders(userId).catch(() => undefined);
    }
  }
}
