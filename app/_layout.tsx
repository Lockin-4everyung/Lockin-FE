import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import NetInfo from '@react-native-community/netinfo';
import { QueryClient, QueryClientProvider, focusManager, onlineManager } from '@tanstack/react-query';
import { isRunningInExpoGo } from 'expo';
import { Stack, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { warmUp } from '@/shared/api/client';
import { AuthProvider, useAuth } from '@/features/auth/AuthContext';
import { colors } from '@/shared/ui/theme';

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: { mutations: { retry: false, networkMode: 'always' } },
});

onlineManager.setEventListener(setOnline =>
  NetInfo.addEventListener(state => setOnline(!!state.isConnected && state.isInternetReachable !== false)),
);

export default function RootLayout() {
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });

  useEffect(() => {
    focusManager.setFocused(AppState.currentState === 'active');
    const subscription = AppState.addEventListener('change', state => focusManager.setFocused(state === 'active'));
    void warmUp().catch(() => undefined);
    if (Platform.OS === 'android' && !isRunningInExpoGo()) {
      void import('expo-notifications').then(({ AndroidImportance, setNotificationChannelAsync }) =>
        setNotificationChannelAsync('study-reminders', {
          name: 'Nhắc giờ học',
          importance: AndroidImportance.HIGH,
        }),
      ).catch(error => console.warn('Không thể tạo kênh nhắc giờ học', error));
    }
    return () => {
      subscription.remove();
    };
  }, []);

  if (!loaded && !error) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const { session, onboarding, pendingInvite, consumeInvite } = useAuth();
  const signedIn = !!session && !onboarding;

  useEffect(() => {
    if (session !== undefined) void SplashScreen.hideAsync();
  }, [session]);

  useEffect(() => {
    if (signedIn && pendingInvite) {
      router.replace({ pathname: '/invite/[token]', params: { token: pendingInvite } });
      void consumeInvite().catch(() => undefined);
    }
  }, [signedIn, pendingInvite, consumeInvite]);

  if (session === undefined) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
      <Stack.Protected guard={!signedIn} redirectTo="(tabs)">
        <Stack.Screen name="(auth)/login" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn} redirectTo="(auth)/login">
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="commitments/[id]" />
      </Stack.Protected>
      <Stack.Screen name="invite/[token]" />
    </Stack>
  );
}
