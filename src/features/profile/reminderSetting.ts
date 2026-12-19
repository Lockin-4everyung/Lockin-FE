import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthContext';
import { sessionVersion } from '@/shared/storage/session';

function storageKey(userId: string) {
  return `lockin.reminder.${userId}`;
}

export async function readReminderSetting(userId: string) {
  return (await AsyncStorage.getItem(storageKey(userId))) !== 'false';
}

export async function writeReminderSetting(userId: string, enabled: boolean) {
  await AsyncStorage.setItem(storageKey(userId), String(enabled));
}

export function useReminderSetting() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const queryClient = useQueryClient();
  const version = sessionVersion();
  const queryKey = ['reminder-setting', userId];
  const query = useQuery({
    queryKey,
    queryFn: () => readReminderSetting(userId),
    enabled: !!userId,
    networkMode: 'always',
  });
  const mutation = useMutation({
    mutationFn: (enabled: boolean) => writeReminderSetting(userId, enabled),
    onSuccess: (_, enabled) => {
      if (sessionVersion() === version) queryClient.setQueryData(queryKey, enabled);
    },
  });

  return {
    enabled: query.data ?? true,
    setEnabled: mutation.mutate,
    pending: query.isPending || mutation.isPending,
    error: query.error ?? mutation.error,
  };
}
