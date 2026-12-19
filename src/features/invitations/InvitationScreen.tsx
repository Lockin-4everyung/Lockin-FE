import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useAuth } from '@/features/auth/AuthContext';
import { signOut } from '@/features/auth/signOut';
import { useReminderPrompt } from '@/features/reminders';
import { ApiError, createIdempotencyKey } from '@/shared/api/client';
import { errorKind, requestErrorMessage, retryable } from '@/shared/domain/errors';
import { formatVietnamDate, formatVietnamTime } from '@/shared/domain/vietnamTime';
import { Badge, Button, Screen, Text, Toast, colors, radius, spacing } from '@/shared/ui';
import { RequestFeedback } from '@/shared/ui/RequestFeedback';
import { Sheet } from '@/shared/ui/Sheet';
import { useHomeOnBack } from '@/shared/ui/useHomeOnBack';
import { useRequest, useSlowRequest } from '@/shared/ui/useRequest';
import { getInvitation, respondToInvitation } from './repository';

type Action = 'accept' | 'decline';

function unavailable(error: unknown) {
  return error instanceof ApiError && (error.status === 404 || error.code === 'INVITE_UNAVAILABLE');
}

function networkError(error: unknown) {
  return retryable(error);
}

export function InvitationScreen({ token }: { token: string }) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const { offerReminder } = useReminderPrompt();
  const accountRequest = useRequest();
  useHomeOnBack();
  const keys = useRef<Partial<Record<Action, string>>>({});
  const [networkDismissed, setNetworkDismissed] = useState(false);
  const invitation = useQuery({
    queryKey: ['invitations', 'preview', session?.user.id, token],
    queryFn: () => getInvitation(token),
    enabled: !!token && !!session,
    retry: false,
    networkMode: 'always',
  });
  const response = useMutation({
    mutationFn: ({ action, key }: { action: Action; key: string }) => respondToInvitation(token, action, key),
    onSuccess: (result, { action }) => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] });
      void queryClient.invalidateQueries({ queryKey: ['schedule'] });
      if (action === 'decline') {
        router.replace('/(tabs)');
        Toast('Đã từ chối lời mời');
      } else {
        router.replace({ pathname: '/commitments/[id]', params: { id: result.commitmentId } });
        if (invitation.data) void offerReminder(invitation.data.startsAt);
      }
    },
  });
  const slow = useSlowRequest(invitation.isFetching || response.isPending);
  const cannotOpen = !token || unavailable(invitation.error) || unavailable(response.error);
  const network = !cannotOpen && !networkDismissed &&
    ((invitation.isError && !invitation.isFetching && networkError(invitation.error))
      || (response.isError && networkError(response.error)));

  function send(action: Action) {
    if (response.isPending) return;
    setNetworkDismissed(false);
    const key = keys.current[action] ??= createIdempotencyKey();
    response.mutate({ action, key });
  }

  function confirmDecline() {
    Alert.alert('Từ chối lời mời?', 'Bạn sẽ không xem được buổi học này nữa.', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Từ chối', style: 'destructive', onPress: () => send('decline') },
    ], { cancelable: true });
  }

  function retryNetwork() {
    setNetworkDismissed(false);
    if (networkError(response.error) && response.variables) response.mutate(response.variables);
    else void invitation.refetch();
  }

  const back = () => router.replace('/(tabs)');
  const preview = invitation.data;

  return (
    <Screen>
      <View style={styles.nav}>
        <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" disabled={response.isPending} onPress={back} style={styles.back}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text variant="titleNav">Lời mời</Text>
        <View style={styles.back} />
      </View>

      {cannotOpen ? (
        <View style={styles.unavailable}>
          <View style={styles.failureIcon}><Ionicons name="alert-circle-outline" size={40} color={colors.neutral} /></View>
          <Text variant="titleScreen" style={styles.center}>Không mở được lời mời này</Text>
          <Text color="textMuted" style={styles.center}>Lời mời đã hết hạn, đã hủy hoặc dành cho email khác.</Text>
          <Text variant="secondary" color="textMuted" style={styles.center}>Đang đăng nhập bằng {session?.user.email}</Text>
          <RequestFeedback error={accountRequest.error} slow={accountRequest.slow} />
          <Button title="Về Lịch" onPress={back} disabled={accountRequest.pending} />
          <Button title="Đổi tài khoản" variant="secondary" loading={accountRequest.pending} onPress={() => void accountRequest.run(() => signOut(token))} />
        </View>
      ) : preview ? (
        <>
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.inviter}>
              <View style={styles.avatar}>
                <Text variant="caption" color="primary">{preview.inviterName.trim().split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase()}</Text>
              </View>
              <Text variant="bodyStrong" style={{ flex: 1 }}>{preview.inviterName} mời bạn</Text>
            </View>
            <View style={styles.card}>
              <View style={styles.details}>
                <Text variant="titleScreen">{preview.purpose}</Text>
                <Text variant="titleSection" color="primary">{formatVietnamTime(preview.startsAt)}–{formatVietnamTime(preview.endsAt)}</Text>
                <Text variant="secondary" color="textMuted">{formatVietnamDate(preview.startsAt)}</Text>
              </View>
              <View style={{ padding: spacing.rowHorizontal }}>
                <Badge icon="time-outline" color="warning" label={`Trả lời trước ${formatVietnamTime(preview.policy.respondBefore)}`} />
              </View>
            </View>
            <RequestFeedback
              error={response.error && !networkError(response.error) ? requestErrorMessage(response.error) : null}
              slow={slow}
            />
          </ScrollView>
          <View style={styles.footer}>
            <View style={{ flex: 1 }}>
              <Button title="Từ chối" variant="secondary" loadingTitle="Đang gửi…" loading={response.isPending && response.variables?.action === 'decline'} disabled={response.isPending && response.variables?.action !== 'decline'} onPress={confirmDecline} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Nhận lời" loadingTitle="Đang gửi…" loading={response.isPending && response.variables?.action === 'accept'} disabled={response.isPending && response.variables?.action !== 'accept'} onPress={() => send('accept')} />
            </View>
          </View>
        </>
      ) : (
        <View style={styles.unavailable}>
          {invitation.isPending || invitation.isFetching ? <ActivityIndicator color={colors.primary} size="large" /> : (
            <>
              <Text color="textMuted">{requestErrorMessage(invitation.error)}</Text>
              <Button title="Thử lại" onPress={retryNetwork} />
            </>
          )}
          <RequestFeedback slow={slow} />
        </View>
      )}

      <Sheet visible={network} onClose={() => setNetworkDismissed(true)}>
        <Text variant="titleScreen">Gửi không được</Text>
        <Text color="textMuted">{errorKind(response.error ?? invitation.error) === 'offline'
          ? 'Kiểm tra kết nối rồi thử lại.' : requestErrorMessage(response.error ?? invitation.error)}</Text>
        <Button title="Thử lại" onPress={retryNetwork} />
        <Button title="Hủy" variant="secondary" onPress={() => setNetworkDismissed(true)} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  nav: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: spacing.touch, height: spacing.touch, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 24, gap: spacing.group },
  inviter: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: radius.group, overflow: 'hidden' },
  details: { backgroundColor: colors.primarySoft, borderRadius: radius.group, padding: spacing.rowHorizontal, gap: 8 },
  footer: { flexDirection: 'row', gap: 12, backgroundColor: colors.surface, padding: spacing.rowHorizontal, marginHorizontal: -spacing.content },
  unavailable: { flex: 1, justifyContent: 'center', gap: 16, paddingBottom: 48 },
  center: { textAlign: 'center' },
  failureIcon: { alignSelf: 'center', width: 76, height: 76, borderRadius: 38, backgroundColor: colors.neutralSoft, alignItems: 'center', justifyContent: 'center' },
});
