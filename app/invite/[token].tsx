import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { InvitationScreen } from '@/features/invitations/InvitationScreen';
import { parseInviteToken } from '@/features/invitations';

export default function InviteRoute() {
  const params = useLocalSearchParams<{ token: string }>();
  const token = parseInviteToken(params.token ?? '') ?? '';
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
    if (!token) {
      router.replace('/login');
      return;
    }
    void rememberInvite(token).finally(() => router.replace('/login')).catch(() => undefined);
  }, [signedIn, token, rememberInvite]);

  if (!signedIn) return null;

  return <InvitationScreen key={token} token={token} />;
}
