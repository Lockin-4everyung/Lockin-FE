import Ionicons from '@expo/vector-icons/Ionicons';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { setStringAsync } from 'expo-clipboard';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Share, View } from 'react-native';
import { useAuth } from '@/features/auth/AuthContext';
import { useReminderPrompt } from '@/features/reminders';
import { errorKind, errorMessage } from '@/shared/domain/errors';
import { Badge, Button, Group, Row, Screen, Text, Toast, colors, radius, spacing } from '@/shared/ui';
import { useOnline } from '@/shared/ui/OfflineBanner';
import { ErrorState, LoadingState, StateView } from '@/shared/ui/StateView';
import { useHomeOnBack } from '@/shared/ui/useHomeOnBack';
import { useSlowRequest } from '@/shared/ui/useRequest';
import { CommitmentForm } from './CommitmentForm';
import { cancelCommitment, detailQuery, resendInvitation, withdraw, type Commitment, type Invitation } from './data';
import { dayLabel, fiveMinutes, invitees, participantEntries, time } from './domain';
import { Attendance, MyResult, ParticipationActions, Result, Timer, useSessionTime } from './Participation';
import { Header, Sheet, styles, useCommand } from './ui';

// The API returns declined for both a direct decline and withdrawal after a schedule change.
const labels = { pending: 'Chưa trả lời', accepted: 'Đã nhận lời', declined: 'Không tham gia', expired: 'Hết hạn', revoked: 'Đã thu hồi' };

async function share(url: string) {
  try {
    const result = await Share.share({ message: url });
    if (result.action === Share.sharedAction) Toast('Đã chia sẻ link');
  } catch {
    Toast('Không chia sẻ được link');
  }
}

function SentSheet({ data, close }: { data: Commitment; close: () => void }) {
  const url = data.inviteUrl;
  return (
    <Sheet close={close}>
      <View style={styles.line}>
        <Text variant="titleSection" style={styles.grow}>Đã gửi lời mời</Text>
        <Pressable accessibilityRole="button" style={styles.link} onPress={close}><Text color="primary" variant="bodyStrong">Xong</Text></Pressable>
      </View>
      {invitees(data).map(i => (
        <Row key={i.id} separator>
          <Text variant="secondary" style={styles.grow}>{i.targetEmail}</Text>
          <Badge icon="checkmark-circle" color="success" label={i.effectiveStatus === 'pending' ? 'Đã gửi' : labels[i.effectiveStatus]} />
        </Row>
      ))}
      {!!url && <>
        <Text variant="secondaryStrong" color="textMuted">Gửi link mời</Text>
        <View style={styles.line}>
          <View style={styles.grow}>
            <Button title="Sao chép link" variant="secondary" onPress={() =>
              setStringAsync(url).then(() => Toast('Đã sao chép link')).catch(() => Toast('Không sao chép được link'))} />
          </View>
          <View style={styles.grow}><Button title="Chia sẻ" variant="secondary" onPress={() => share(url)} /></View>
        </View>
      </>}
    </Sheet>
  );
}

function InvitationRow({ item, onResend, separator }: {
  item: Invitation; onResend?: () => void; separator: boolean;
}) {
  const status = item.effectiveStatus;
  return (
    <Row separator={separator} separatorInset={62}>
      <View style={styles.avatar}><Ionicons name="mail" size={18} color={colors.neutral} /></View>
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Text>{item.targetEmail}</Text>
        <View style={[styles.line, { flexWrap: 'wrap' }]}>
          <Badge label={labels[status]} icon={status === 'pending' ? 'time-outline' : status === 'accepted' ? 'checkmark-circle' : 'remove-circle-outline'}
            color={status === 'pending' ? 'warning' : status === 'accepted' ? 'success' : 'neutral'} />
          {status === 'pending' && <Pressable accessibilityRole="button" disabled={!onResend}
            accessibilityLabel={'Gửi lại cho ' + item.targetEmail} hitSlop={10} onPress={onResend}>
            <Text variant="secondaryStrong" color={onResend ? 'primary' : 'disabledText'}>Gửi lại</Text>
          </Pressable>}
        </View>
      </View>
    </Row>
  );
}

export function DetailScreen() {
  const { id, sent } = useLocalSearchParams<{ id: string; sent?: string }>();
  const [showSent, setShowSent] = useState(sent === '1');
  const { offerReminder } = useReminderPrompt();
  const [form, setForm] = useState<Commitment>();
  const [refreshing, setRefreshing] = useState(false);
  const self = useAuth().session?.user.id;
  const enabled = useIsFocused() && !form;
  const client = useQueryClient();
  const query = detailQuery(id);
  const detail = useQuery({ ...query, enabled, staleTime: 0, refetchInterval: 15_000, placeholderData: keepPreviousData });
  const data = detail.data;
  const guestKey = ['previous-invitations', id];
  const start = Date.parse(data?.startsAt ?? '');
  const end = Date.parse(data?.endsAt ?? '');
  const cancelled = data?.effectiveStatus === 'cancelled';
  const now = useSessionTime(enabled && !cancelled, start, end);
  const cancel = useCommand<Commitment>(result => {
    // After cancellation the API no longer distinguishes earlier removals from newly revoked invites.
    if (data) client.setQueryData(guestKey, invitees(data));
    client.setQueryData(query.queryKey, result);
    void client.invalidateQueries({ queryKey: ['schedule'] });
  }, code => {
    Toast(code === 'WINDOW_CLOSED' ? 'Đã quá giờ hủy buổi học' : errorMessage(code));
    void detail.refetch();
  });
  const resend = useCommand<string>(email => {
    Toast('Đã gửi lại cho ' + email);
    void detail.refetch();
  }, code => Toast(errorMessage(code)));
  const leave = useCommand<Awaited<ReturnType<typeof withdraw>>>(() => {
    void client.invalidateQueries({ queryKey: ['schedule'] });
    router.dismissTo('/');
    Toast('Đã báo không đi được');
  }, code => {
    Toast(code === 'WINDOW_CLOSED' ? 'Buổi học đã bắt đầu, không rời được nữa' : errorMessage(code));
    void detail.refetch();
  });
  const online = useOnline();
  const slow = useSlowRequest(detail.isFetching && !data);
  async function refresh() {
    if (!online) {
      Toast('Chưa có mạng');
      return;
    }
    setRefreshing(true);
    try {
      await detail.refetch({ cancelRefetch: false });
    } finally {
      setRefreshing(false);
    }
  }

  useHomeOnBack();
  const back = () => router.canGoBack() ? router.back() : router.replace('/');
  const missing = errorKind(detail.error) === 'notFound';
  if (!data || missing) {
    const retry = () => {
      if (!online) Toast('Chưa có mạng');
      void detail.refetch({ cancelRefetch: false });
    };
    return (
      <Screen>
        <Header title="Chi tiết buổi học" onBack={back} />
        {missing ? <StateView icon="search-outline" title="Không tìm thấy buổi học"
          description="Buổi học có thể đã bị xóa hoặc bạn không còn trong danh sách."
          action={{ title: 'Về Lịch', onPress: () => router.dismissTo('/') }} />
          : !detail.isFetching && (detail.isError || detail.isPaused || !online)
            ? <ErrorState error={detail.error} offline={!online} onRetry={retry} />
            : <LoadingState slow={slow} />}
      </Screen>
    );
  }

  const creator = data.myRole === 'creator';
  const me = data.roster.find(m => m.userId === self);
  const ended = !cancelled && now >= end;
  const active = !cancelled && now >= start && !ended;
  const showAttendance = !cancelled && now >= start - 2 * fiveMinutes;
  const editable = creator && !cancelled && now < start - fiveMinutes;
  const url = creator && !cancelled && now < start && data.inviteUrl;
  const guests = creator && !cancelled && now < start ? invitees(data) : [];
  const invitations = guests.filter(i => i.effectiveStatus !== 'accepted');
  const count = data.roster.filter(m => m.checkIn).length;
  const roster = ended ? data.roster.filter(m => m !== me) : data.roster;
  const entries = participantEntries(roster, cancelled ? [] : invitations);
  const busy = cancel.busy || resend.busy || leave.busy;
  // The API allows leaving only after the creator changed the time, before the session starts.
  const canLeave = !creator && !!me && !cancelled && !!data.scheduleChangedAt && now < start;
  function confirmCancel() {
    Alert.alert('Hủy buổi học này?', 'Mọi người sẽ được báo buổi học đã hủy.', [
      { text: 'Giữ buổi học', style: 'cancel' },
      { text: 'Hủy buổi học', style: 'destructive', onPress: () => cancel.submit(key => cancelCommitment(id, key)) },
    ]);
  }

  function confirmLeave() {
    Alert.alert('Không đi được buổi này?', 'Bạn sẽ rời buổi học và không nhận nhắc giờ nữa.', [
      { text: 'Ở lại', style: 'cancel' },
      { text: 'Không đi được', style: 'destructive', onPress: () => leave.submit(key => withdraw(id, key)) },
    ]);
  }

  return (
    <Screen>
      <Header title={ended ? 'Kết quả buổi học' : 'Chi tiết buổi học'} onBack={back} action={editable &&
        <Pressable accessibilityRole="button" style={styles.link} disabled={busy} onPress={() => setForm(data)}>
          <Text color="primary" variant="bodyStrong">Sửa</Text>
        </Pressable>} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }} refreshControl={
        <RefreshControl refreshing={refreshing && !detail.isPaused} onRefresh={() => void refresh()} />
      }>
        <View style={{ padding: 16, gap: 6, borderRadius: radius.group, marginBottom: spacing.group,
          backgroundColor: cancelled ? colors.neutralSoft : colors.primarySoft }}>
          <Text variant="titleScreen">{data.purpose}</Text>
          <Text variant="titleSection" color={cancelled ? 'neutral' : 'primaryPressed'}>{time(data.startsAt)}–{time(data.endsAt)}</Text>
          <Text variant="secondary" color="neutral">{dayLabel(data.startsAt, now)}</Text>
          {cancelled ? <Badge label="Đã hủy" icon="remove-circle-outline" />
            : me?.outcome?.value === 'left_early' ? <Text color="warning">Bạn đã rời lúc {time(me.outcome.reportedAt)}</Text>
            : active ? <>
              <Badge label="Đang diễn ra" icon="timer-outline" color="primary" />
              <Timer start={start} end={end} now={now} />
            </> : ended ? <Badge label="Đã kết thúc" icon="calendar-outline" />
            : showAttendance ? <Text color="primary" variant="secondary">Bắt đầu sau {Math.ceil((start - now) / 60_000)} phút</Text>
            : <Badge label="Sắp diễn ra" icon="calendar-outline" />}
          {(detail.isError || detail.isPaused) && <Text variant="secondary" color="warning">Chưa cập nhật từ {time(data.serverNow)}</Text>}
        </View>
        {me && !cancelled && (ended || me.outcome) && <MyResult member={me} />}
        {roster.length > 0 && <>
          <View style={[styles.line, { marginBottom: 8 }]}>
            <Text variant="titleSection" style={styles.grow}>Thành viên</Text>
            {showAttendance ? <Text variant="secondary" color="textMuted">{count}/{data.roster.length} đã điểm danh</Text>
              : creator && !cancelled && <Text variant="secondary" color="textMuted">{data.roster.length}/{guests.length + 1} đã nhận lời</Text>}
          </View>
          <Group>
            {entries.map((entry, index) => {
              const separator = index < entries.length - 1;
              if (entry.kind === 'invitation') {
                const item = entry.invitation;
                return (
                  <InvitationRow key={entry.key} item={item} separator={separator}
                    onResend={busy ? undefined : () => resend.submit(async key => {
                      await resendInvitation(id, item.id, key);
                      return item.targetEmail;
                    })} />
                );
              }
              const member = entry.member;
              const name = member.displayName || (member.role === 'creator' ? 'Người tạo' : 'Thành viên');
              const initials = name.split(/\s+/).slice(-2).map(word => word[0]).join('').toUpperCase();
              return (
                <Row key={entry.key} separator={separator} separatorInset={62}>
                  <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}><Text color="primary" variant="secondaryStrong">{initials}</Text></View>
                  <View style={{ flex: 1, marginLeft: 10, gap: 3 }}>
                    <Text>{name}{member.userId === self ? ' (bạn)' : ''}</Text>
                    {showAttendance ? <View style={[styles.line, { flexWrap: 'wrap', rowGap: 3 }]}>
                      <Attendance checkIn={member.checkIn} />
                      {(ended || member.outcome) && <Result member={member} />}
                    </View> : !cancelled && <Badge label="Đã nhận lời" icon="checkmark-circle" color="success" />}
                  </View>
                </Row>
              );
            })}
          </Group>
        </>}
        {(url || editable) && <Group>
          {!!url && <Row separator={editable} onPress={() => share(url)}>
            <Ionicons name="share-social-outline" size={22} color={colors.primary} />
            <Text style={{ marginLeft: 10 }} color="primary">Chia sẻ link mời</Text>
          </Row>}
          {editable && <Row onPress={busy ? undefined : confirmCancel}>
            <Text color="danger">{cancel.busy ? 'Đang gửi…' : 'Hủy buổi học'}</Text>
          </Row>}
        </Group>}
        {canLeave && <Group>
          <Row onPress={busy ? undefined : confirmLeave}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text color="danger">{leave.busy ? 'Đang gửi…' : 'Không đi được'}</Text>
              <Text variant="secondary" color="textMuted">Giờ học đã đổi, báo nếu bạn không đi được nữa</Text>
            </View>
          </Row>
        </Group>}
      </ScrollView>
      {cancelled && creator && <View style={styles.footer}>
        <Button title="Tạo lại buổi học" onPress={() => setForm({
          ...data, invitations: client.getQueryData<Invitation[]>(guestKey) ?? data.invitations,
        })} />
      </View>}
      {!cancelled && me && <ParticipationActions id={id} member={me} start={start} end={end} now={now} />}
      {showSent && creator && !cancelled && <SentSheet data={data} close={() => {
        setShowSent(false);
        void offerReminder(data.startsAt);
      }} />}
      {form && <CommitmentForm source={form} close={() => setForm(undefined)} />}
      {cancel.errorSheet}
      {resend.errorSheet}
      {leave.errorSheet}
    </Screen>
  );
}
