import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { InvitationScreen } from '@/features/invitations/InvitationScreen';
import { parseInviteToken } from '@/features/invitations';

export default function InviteRoute() {
  const params = useLocalSearchParams<{ token: string }>();
  const token = parseInviteToken(params.token ?? '') ?? '';
  const { session, onboarding, rememberInvite } = useAuth();
  const signedIn = !!session && !onboarding;

  useEffect(() => {
    if (signedIn) return;
    // Also when the session expires on this screen: keep the token so signing in again returns here.
    if (!token) {
      router.replace('/login');
      return;
    }
    void rememberInvite(token).finally(() => router.replace('/login')).catch(() => undefined);
  }, [signedIn, token, rememberInvite]);

  if (!signedIn) return null;

  return <InvitationScreen key={token} token={token} />;
}
