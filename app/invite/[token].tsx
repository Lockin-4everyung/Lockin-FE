import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { Button, Screen, Text } from '@/shared/ui';

export default function InvitePlaceholder() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { session, onboarding, rememberInvite } = useAuth();
  const signedIn = !!session && !onboarding;
  const wasSignedIn = useRef(signedIn);

  useEffect(() => {
    if (signedIn) {
      wasSignedIn.current = true;
      return;
    }
    if (wasSignedIn.current) {
      router.replace('/login');
      return;
    }
    if (!token) return;
    void rememberInvite(token).finally(() => router.replace('/login')).catch(() => undefined);
  }, [signedIn, token, rememberInvite]);

  if (!signedIn) return null;

  return (
    <Screen title="Lời mời">
      <Text color="textMuted" style={{ marginBottom: 24 }}>{token}</Text>
      <Button title="Về Lịch" onPress={() => router.replace('/(tabs)')} />
    </Screen>
  );
}
