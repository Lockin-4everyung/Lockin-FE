import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { setStringAsync } from 'expo-clipboard';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Share, View } from 'react-native';
import { ApiError, serverNow } from '@/shared/api/client';
import { errorMessage } from '@/shared/domain/errors';
import { getSession } from '@/shared/storage/session';
import { Badge, Button, Group, Row, Screen, Text, Toast, colors, radius, spacing } from '@/shared/ui';
import { CommitmentForm } from './CommitmentForm';
import { cancelCommitment, detailQuery, resendInvitation, type Commitment, type Invitation } from './data';
import { dayLabel, invitees, time } from './domain';
import { Header, Sheet, styles, useCommand } from './ui';

const statuses = { scheduled: 'Sắp diễn ra', active: 'Đang diễn ra', ended: 'Đã kết thúc', cancelled: 'Đã hủy' };
const labels = { pending: 'Chưa trả lời', accepted: 'Đã nhận lời', declined: 'Đã từ chối', expired: 'Hết hạn', revoked: 'Đã thu hồi' };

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
  const [form, setForm] = useState<Commitment>();
  const [self, setSelf] = useState<string>();
  const enabled = useIsFocused() && !form;
  const client = useQueryClient();
  const query = detailQuery(id);
  const detail = useQuery({ ...query, enabled, refetchInterval: 15_000 });
  const data = detail.data;
  const guestKey = ['previous-invitations', id];
  useEffect(() => {
    getSession().then(session => setSelf(session?.user.id)).catch(() => Toast('Không đọc được phiên đăng nhập'));
  }, []);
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
  const back = () => router.canGoBack() ? router.back() : router.replace('/');
  if (!data || (detail.error instanceof ApiError && [401, 403, 404].includes(detail.error.status))) return (
    <Screen>
      <Header title="Chi tiết buổi học" onBack={back} />
      {detail.isLoading ? <ActivityIndicator /> : <Button title="Tải lại buổi học" onPress={() => detail.refetch()} />}
    </Screen>
  );

  const creator = data.myRole === 'creator';
  const cancelled = data.effectiveStatus === 'cancelled';
  const opens = Date.parse(data.startsAt) - 300_000;
  const now = +serverNow();
  const editable = creator && !cancelled && now < opens;
  const url = creator && !cancelled && now < Date.parse(data.startsAt) && data.inviteUrl;
  const invitations = creator ? invitees(data) : [];
  const busy = cancel.busy || resend.busy;
  function confirmCancel() {
    Alert.alert('Hủy buổi học này?', 'Mọi người sẽ được báo buổi học đã hủy.', [
      { text: 'Giữ buổi học', style: 'cancel' },
      { text: 'Hủy buổi học', style: 'destructive', onPress: () => cancel.submit(key => cancelCommitment(id, key)) },
    ]);
  }

  return (
    <Screen>
      <Header title="Chi tiết buổi học" onBack={back} action={editable &&
        <Pressable accessibilityRole="button" style={styles.link} disabled={busy} onPress={() => setForm(data)}>
          <Text color="primary" variant="bodyStrong">Sửa</Text>
        </Pressable>} />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={{ padding: 16, gap: 6, borderRadius: radius.group, marginBottom: spacing.group,
          backgroundColor: cancelled ? colors.neutralSoft : colors.primarySoft }}>
          <Text variant="titleScreen">{data.purpose}</Text>
          <Text variant="titleSection" color={cancelled ? 'neutral' : 'primaryPressed'}>{time(data.startsAt)}–{time(data.endsAt)}</Text>
          <Text variant="secondary" color="neutral">{dayLabel(data.startsAt, now)}</Text>
          <Badge label={statuses[data.effectiveStatus]} icon={cancelled ? 'remove-circle-outline' : 'calendar-outline'} />
        </View>
        <View style={[styles.line, { marginBottom: 8 }]}>
          <Text variant="titleSection" style={styles.grow}>Thành viên</Text>
          {creator && !cancelled && <Text variant="secondary" color="textMuted">{data.roster.length}/{invitations.length + 1} đã nhận lời</Text>}
        </View>
        <Group>
          {data.roster.map((member, index) => {
            const name = member.displayName || (member.role === 'creator' ? 'Người tạo' : 'Thành viên');
            const initials = name.split(/\s+/).slice(-2).map(word => word[0]).join('').toUpperCase();
            return (
              <Row key={member.membershipId} separator={index < data.roster.length - 1 || !!invitations.length} separatorInset={62}>
                <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}><Text color="primary" variant="secondaryStrong">{initials}</Text></View>
                <View style={{ flex: 1, marginLeft: 10, gap: 3 }}>
                  <Text>{name}{member.userId === self ? ' (bạn)' : ''}</Text>
                  {!cancelled && <Badge label="Đã nhận lời" icon="checkmark-circle" color="success" />}
                </View>
              </Row>
            );
          })}
          {!cancelled && invitations.map((item, i) => <InvitationRow key={item.id} item={item} separator={i < invitations.length - 1}
            onResend={busy ? undefined : () => resend.submit(async key => {
              await resendInvitation(id, item.id, key);
              return item.targetEmail;
            })} />)}
        </Group>
        {(url || editable) && <Group>
          {!!url && <Row separator={editable} onPress={() => share(url)}>
            <Ionicons name="share-social-outline" size={22} color={colors.primary} />
            <Text style={{ marginLeft: 10 }} color="primary">Chia sẻ link mời</Text>
          </Row>}
          {editable && <Row onPress={busy ? undefined : confirmCancel}>
            <Text color="danger">{cancel.busy ? 'Đang gửi…' : 'Hủy buổi học'}</Text>
          </Row>}
        </Group>}
      </ScrollView>
      {(!cancelled || creator) && <View style={styles.footer}>
        {cancelled ? <Button title="Tạo lại buổi học" onPress={() => setForm({
          ...data, invitations: client.getQueryData<Invitation[]>(guestKey) ?? data.invitations,
        })} />
          : <Button disabled title={'Điểm danh lúc ' + time(opens)} />}
      </View>}
      {showSent && creator && !cancelled && <SentSheet data={data} close={() => setShowSent(false)} />}
      {form && <CommitmentForm source={form} close={() => setForm(undefined)} />}
      {cancel.errorSheet}
      {resend.errorSheet}
    </Screen>
  );
}
