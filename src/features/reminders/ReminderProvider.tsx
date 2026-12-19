import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import { useAuth } from '@/features/auth/AuthContext';
import { useReminderSetting } from '@/features/profile/reminderSetting';
import { serverNow } from '@/shared/api/client';
import { onSessionCleared, sessionVersion } from '@/shared/storage/session';
import { Button, Text, colors, Toast } from '@/shared/ui';
import { Sheet } from '@/shared/ui/Sheet';
import { cancelAllReminders, reminderPermissionGranted, requestReminderPermission, syncReminders } from './notifications';
import { reminderTime } from './planReminder';
import { getUpcomingReminderItems } from './repository';

const askedKey = 'lockin.reminder.permission-prompted';
type ReminderContextValue = {
  permissionGranted: boolean | undefined;
  offerReminder: (startsAt: string) => Promise<void>;
};
const ReminderContext = createContext<ReminderContextValue | null>(null);

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export function ReminderProvider({ children }: { children: ReactNode }) {
  const { session, onboarding } = useAuth();
  const userId = session?.user.id;
  const signedIn = !!userId && !onboarding;
  const setting = useReminderSetting();
  const queryClient = useQueryClient();
  const [permissionGranted, setPermissionGranted] = useState<boolean>();
  const [prompt, setPrompt] = useState(false);
  const [asking, setAsking] = useState(false);
  const checkingPrompt = useRef(false);

  useEffect(() => {
    const refreshPermission = () => {
      void reminderPermissionGranted().then(setPermissionGranted, () => setPermissionGranted(false));
    };
    refreshPermission();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refreshPermission();
    });
    return () => subscription.remove();
  }, []);

  const allowed = signedIn && !setting.pending && setting.enabled && permissionGranted === true;
  const schedule = useQuery({
    queryKey: ['schedule', 'reminders', userId],
    queryFn: getUpcomingReminderItems,
    enabled: allowed,
    refetchOnWindowFocus: 'always',
  });

  useEffect(() => {
    if (allowed && schedule.data) void syncReminders(schedule.data).catch(() => undefined);
  }, [allowed, schedule.data, schedule.dataUpdatedAt]);

  useEffect(() => {
    if (userId && !setting.pending && (!setting.enabled || permissionGranted === false)) {
      void cancelAllReminders(userId).catch(() => undefined);
    }
  }, [userId, setting.pending, setting.enabled, permissionGranted]);

  useEffect(() => onSessionCleared(({ userId: clearedUser }) => {
    setPrompt(false);
    if (clearedUser) void cancelAllReminders(clearedUser).catch(() => undefined);
  }), []);

  useEffect(() => {
    if (!signedIn) return;
    function open(response: Notifications.NotificationResponse) {
      const data = response.notification.request.content.data;
      if (data?.lockinReminder === true) {
        Notifications.clearLastNotificationResponse();
        if (data.userId === userId && typeof data.commitmentId === 'string') {
          router.push({ pathname: '/commitments/[id]', params: { id: data.commitmentId } });
        }
      }
    }
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last);
    return () => subscription.remove();
  }, [signedIn, userId]);

  async function offerReminder(startsAt: string) {
    void queryClient.invalidateQueries({ queryKey: ['schedule'] });
    const target = reminderTime(startsAt);
    if (!signedIn || !setting.enabled || !Number.isFinite(target) || target <= serverNow().getTime() || checkingPrompt.current) return;
    checkingPrompt.current = true;
    const version = sessionVersion();
    try {
      const permitted = await reminderPermissionGranted();
      setPermissionGranted(permitted);
      if (!permitted && !await AsyncStorage.getItem(askedKey) && version === sessionVersion()) {
        await AsyncStorage.setItem(askedKey, 'true');
        if (version === sessionVersion()) setPrompt(true);
      }
    } catch {
      // A device without notifications can still use the study schedule.
    } finally {
      checkingPrompt.current = false;
    }
  }

  async function allowReminder() {
    setAsking(true);
    try {
      setPermissionGranted(await requestReminderPermission());
    } catch {
      Toast('Không bật được nhắc giờ học');
    } finally {
      setPrompt(false);
      setAsking(false);
    }
  }

  return (
    <ReminderContext.Provider value={{ permissionGranted, offerReminder }}>
      {children}
      <Sheet visible={prompt} onClose={() => { if (!asking) setPrompt(false); }}>
        <View style={{ alignSelf: 'center', width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="notifications" size={32} color={colors.primary} />
        </View>
        <Text variant="titleScreen" style={{ textAlign: 'center' }}>Nhắc bạn 10 phút trước giờ học?</Text>
        <Button title="Bật nhắc" loading={asking} onPress={() => void allowReminder()} />
        <Button title="Để sau" variant="secondary" disabled={asking} onPress={() => setPrompt(false)} />
      </Sheet>
    </ReminderContext.Provider>
  );
}

export function useReminderPrompt() {
  const context = useContext(ReminderContext);
  if (!context) throw new Error('ReminderProvider is required');
  return context;
}
