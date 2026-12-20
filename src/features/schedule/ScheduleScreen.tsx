import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useContext, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { parseInviteToken } from '@/features/invitations';
import { serverNow } from '@/shared/api/client';
import { Badge, Button, Group, Row, Screen, Text, Toast, colors, radius, sessionColors, spacing } from '@/shared/ui';
import { useOnline } from '@/shared/ui/OfflineBanner';
import { RequestFeedback } from '@/shared/ui/RequestFeedback';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/StateView';
import { SlowWarmupContext, useSlowRequest } from '@/shared/ui/useRequest';
import { detailQuery, listPendingInvitations, listSchedule, upcomingQuery, type ScheduleItem } from '../commitments/data';
import { dayKey, dayLabel, time } from '../commitments/domain';
import { CommitmentForm } from '../commitments/CommitmentForm';
import { Sheet, styles } from '../commitments/ui';
import { isScheduleEmpty } from './domain';

function Creator({ item }: { item: ScheduleItem }) {
  const detail = useQuery({ ...detailQuery(item.id), staleTime: 300_000 });
  const name = detail.data?.roster.find(m => m.role === 'creator')?.displayName;
  return <Text variant="secondary" color="textMuted">{name ? name + ' tạo' : 'Bạn được mời'}</Text>;
}

function InviteLink({ close }: { close: () => void }) {
  const [input, setInput] = useState('');
  const token = parseInviteToken(input);
  function open() {
    if (!token) return;
    close();
    router.push({ pathname: '/invite/[token]', params: { token } });
  }
  return (
    <Sheet close={close}>
      <Text variant="titleSection">Mở link mời trong email để trả lời</Text>
      <TextInput accessibilityLabel="Dán link mời" placeholder="Dán link mời" placeholderTextColor={colors.placeholder}
        autoCapitalize="none" autoCorrect={false} onChangeText={setInput} onSubmitEditing={open}
        style={[styles.input, { backgroundColor: colors.canvas }]} />
      {!!input && !token && <Text color="danger">Link mời chưa đúng định dạng</Text>}
      <Button title="Mở lời mời" disabled={!token} onPress={open} />
    </Sheet>
  );
}

type Pending = Awaited<ReturnType<typeof listPendingInvitations>>['items'][number];

function Entry({ item, separator, onPress }: {
  item: ScheduleItem | Pending; separator: boolean; onPress: () => void;
}) {
  const cancelled = 'effectiveStatus' in item && item.effectiveStatus === 'cancelled';
  const muted = cancelled ? 'textMuted' : 'text';
  const dot = 'inviterName' in item ? sessionColors.purple : item.color ?? sessionColors.blue;
  return (
    <Row onPress={onPress} separator={separator} separatorInset={80}>
      <View style={{ width: 64, alignSelf: 'flex-start' }}>
        <Text variant="time" color={muted}>{time(item.startsAt)}</Text>
        <Text variant="secondary" color="textMuted">{time(item.endsAt)}</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={[styles.line, { alignItems: 'flex-start', gap: 8 }]}>
          <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 7, backgroundColor: cancelled ? colors.neutral : dot }} />
          <Text variant="bodyStrong" color={muted} style={styles.grow}>{item.purpose}</Text>
        </View>
        {'inviterName' in item ? <>
          <Text variant="secondary" color="textMuted">{item.inviterName} mời bạn</Text>
          <Text variant="secondary" color="textMuted">{dayLabel(item.startsAt, +serverNow())}</Text>
        </> : item.myRole === 'creator'
          ? <Text variant="secondary" color="textMuted">Bạn tạo</Text>
          : <Creator item={item} />}
        {cancelled && <Badge icon="remove-circle-outline" label="Đã hủy" />}
      </View>
    </Row>
  );
}

export function ScheduleScreen() {
  const [modal, setModal] = useState<'new' | 'invite'>();
  const enabled = useIsFocused() && !modal;
  const online = useOnline();
  const upcoming = useQuery({ ...upcomingQuery, enabled });
  // Upcoming excludes cancelled sessions, even if their original date is in the future.
  const cancelled = useQuery({ queryKey: ['schedule', 'cancelled'], enabled, retry: false,
    queryFn: () => listSchedule({ scope: 'history', status: 'cancelled' }) });
  const pending = useQuery({ queryKey: ['invitations'], queryFn: listPendingInvitations, enabled, retry: false });
  const queries = [upcoming, cancelled, pending];
  const stale = !online || queries.some(q => q.isError);
  const updated = queries.map(q => q.data?.serverNow).filter(t => !!t).sort()[0];
  const loaded = !!upcoming.data;
  // Offline queries pause instead of failing, so a first load without cache shows the error state too.
  const failed = !loaded && !upcoming.isFetching && (upcoming.isError || upcoming.isPaused || !online);
  const slow = useSlowRequest(upcoming.isFetching);
  const awaitingData = queries.some(q => !q.data && q.isFetching);
  const wakingUp = useContext(SlowWarmupContext) && awaitingData;
  const refresh = () => {
    if (!online) Toast('Chưa có mạng');
    // Keep an in-flight request instead of starting a second one while the server wakes up.
    queries.forEach(q => void q.refetch({ cancelRefetch: false }));
  };
  const invitations = pending.data?.items ?? [];
  const now = +serverNow();
  const days = new Map<string, ScheduleItem[]>();
  const items = [...(upcoming.data?.items ?? []), ...(cancelled.data?.items ?? [])]
    .filter(i => Date.parse(i.endsAt) > now)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  for (const item of items) {
    const key = dayKey(item.startsAt);
    const group = days.get(key) ?? [];
    group.push(item);
    days.set(key, group);
  }
  const create = () => setModal('new');
  const close = () => setModal(undefined);
  return (
    <Screen title="Lịch" edges={['top', 'left', 'right']} action={
      <Pressable accessibilityRole="button" accessibilityLabel="Tạo buổi học" onPress={create}
        style={({ pressed }) => [styles.link, { borderRadius: radius.pill, backgroundColor: pressed ? colors.neutralSoft : colors.surface }]}>
        <Ionicons name="add" size={26} color={colors.primaryPressed} />
      </Pressable>
    }>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }} refreshControl={
        <RefreshControl refreshing={queries.some(q => q.isRefetching)} onRefresh={refresh} />
      }>
        {wakingUp && <RequestFeedback wakingUp />}
        {loaded && stale && <Pressable onPress={refresh} accessibilityRole="button" style={{ paddingBottom: spacing.group }}>
          <Text color="warning">{updated ? 'Chưa cập nhật từ ' + time(updated) : 'Không tải được lịch. Chạm để thử lại.'}</Text>
        </Pressable>}
        {invitations.length > 0 && <Group title="Chờ bạn trả lời">
          {invitations.map((item, index) => <Entry key={item.id} item={item}
            separator={index < invitations.length - 1} onPress={() => setModal('invite')} />)}
        </Group>}
        {loaded && slow && !wakingUp && <Text variant="secondary" color="textMuted" style={{ paddingBottom: spacing.group }}>Đang kết nối máy chủ…</Text>}
        {Array.from(days, ([day, group]) => <Group key={day} title={dayLabel(group[0].startsAt, now)}>
          {group.map((item, index) => <Entry key={item.id} item={item} separator={index < group.length - 1}
            onPress={() => router.push({ pathname: '/commitments/[id]', params: { id: item.id } })} />)}
        </Group>)}
        {!loaded || (awaitingData && !items.length && !invitations.length)
          ? failed ? <ErrorState error={upcoming.error} offline={!online} onRetry={refresh} /> : <LoadingState slow={slow && !wakingUp} />
          : isScheduleEmpty(cancelled.data ? items.length : undefined, pending.data?.items.length) && <EmptyState icon="calendar-outline" title="Chưa có buổi học nào"
            description="Tạo buổi học rồi mời bạn bè cùng học." action={{ title: 'Tạo buổi học', onPress: create }} />}
      </ScrollView>
      {modal === 'invite' && <InviteLink close={close} />}
      {modal === 'new' && <CommitmentForm close={close} />}
    </Screen>
  );
}
