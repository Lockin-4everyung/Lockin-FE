import { focusManager, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { serverNow } from '@/shared/api/client';
import { errorMessage } from '@/shared/domain/errors';
import { Badge, Button, Group, Row, Text, Toast, colors } from '@/shared/ui';
import { checkIn, detailQuery, reportOutcome, type Commitment, type Member, type Outcome } from './data';
import { availableOutcome, checkInWindow, countdown, fiveMinutes, time } from './domain';
import { Sheet, styles, useCommand } from './ui';

export function useSessionTime(enabled: boolean, start: number, end: number) {
  const focused = useSyncExternalStore(focusManager.subscribe, () => focusManager.isFocused());
  const [, tick] = useState(0);
  const now = +serverNow();
  useEffect(() => {
    if (!enabled || !focused || !Number.isFinite(end) || now >= end) return;
    const remaining = start - now;
    const delay = remaining > 2 * fiveMinutes ? remaining - 2 * fiveMinutes
      : remaining > 0 ? (remaining - 1) % 60_000 + 1 : (end - now - 1) % 1000 + 1;
    // The last millisecond of the on-time window still counts as on time.
    const late = start + fiveMinutes + 1 - now;
    const timer = setTimeout(() => tick(n => n + 1), Math.min(delay, late > 0 ? late : Infinity, 86_400_000));
    return () => clearTimeout(timer);
  }, [enabled, focused, start, end, now]);
  return now;
}

export function Timer({ start, end, now }: { start: number; end: number; now: number }) {
  return <>
    <Text variant="secondary" color="neutral">Thời gian còn lại</Text>
    <Text variant="timer" color="primaryPressed" style={{ fontVariant: ['tabular-nums'] }} adjustsFontSizeToFit numberOfLines={1}>
      {countdown(end - now)}
    </Text>
    <View style={{ height: 4, flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 2 }}>
      <View style={{ width: `${100 * (now - start) / (end - start)}%`, backgroundColor: colors.primary, borderRadius: 2 }} />
    </View>
    <View style={[styles.line, { justifyContent: 'space-between' }]}>
      <Text variant="caption" color="textMuted">{time(start)}</Text>
      <Text variant="caption" color="textMuted">{time(end)}</Text>
    </View>
  </>;
}

export function Attendance({ checkIn: saved, showTime = true }: Pick<Member, 'checkIn'> & { showTime?: boolean }) {
  if (!saved) return <Badge icon="remove-circle-outline" label="Chưa điểm danh" />;
  const late = saved.classification === 'late';
  return <Badge color={late ? 'warning' : 'success'} icon={late ? 'time-outline' : 'checkmark-circle'}
    label={(late ? 'Trễ' : 'Đúng giờ') + (showTime ? ' ' + time(saved.confirmedAt) : '')} />;
}

export function Result({ member, own }: { member: Member; own?: boolean }) {
  const outcome = member.outcome;
  if (!outcome) return <Badge icon="remove-circle-outline" label={member.checkIn ? 'Chưa báo kết quả' : 'Không có'} />;
  return outcome.value === 'completed'
    ? <Badge icon="checkmark-circle" color="success" label="Học xong" />
    : <Badge icon="exit-outline" color="warning" label={own ? 'Rời sớm' : 'Rời sớm ' + time(outcome.reportedAt)} />;
}

export function MyResult({ member }: { member: Member }) {
  return (
    <Group title="Của bạn">
      <Row separator>
        <Text style={styles.grow}>Điểm danh</Text>
        <Attendance checkIn={member.checkIn} />
      </Row>
      <Row>
        <Text style={styles.grow}>Kết quả</Text>
        <View style={{ gap: 4, alignItems: 'flex-end' }}>
          <Result member={member} own />
          {member.outcome && <Text variant="caption" color="textMuted">Bạn tự báo lúc {time(member.outcome.reportedAt)}</Text>}
        </View>
      </Row>
    </Group>
  );
}

type Props = { id: string; member: Member; start: number; end: number; now: number };

export function ParticipationActions({ id, member, start, end, now }: Props) {
  const [confirm, setConfirm] = useState<Outcome | null>(null);
  const client = useQueryClient();
  const queryKey = detailQuery(id).queryKey;
  const window = checkInWindow(start, end, now);
  const outcome = availableOutcome(member, end, now);
  const early = outcome === 'left_early';
  const send = useCommand<Pick<Member, 'checkIn' | 'outcome'>>(saved => {
    client.setQueryData<Commitment>(queryKey, old => old && ({
      ...old, roster: old.roster.map(m => m.userId === member.userId ? { ...m, ...saved } : m),
    }));
    void client.invalidateQueries({ queryKey });
    void client.invalidateQueries({ queryKey: ['schedule'] });
    void client.invalidateQueries({ queryKey: ['history'] });
  }, code => {
    Toast(code === 'WINDOW_CLOSED' && member.checkIn ? 'Đã quá giờ báo kết quả này' : errorMessage(code));
    void client.invalidateQueries({ queryKey });
  });

  const needsCheckIn = !member.checkIn && window !== 'ended';
  if (!needsCheckIn && !outcome && !send.errorSheet && !send.busy) return null;
  const close = () => setConfirm(null);
  return (
    <View style={[styles.footer, { gap: 8 }]}>
      {send.busy ? <Button title="Đang gửi…" loading loadingTitle="Đang gửi…" />
        : needsCheckIn && <>
          {window === 'on_time' && <Text variant="secondaryStrong" color="primary" style={{ textAlign: 'center' }}>
            Đúng giờ đến {time(start + fiveMinutes)}
          </Text>}
          <Button disabled={window === 'early'} variant={window === 'late' ? 'warning' : 'primary'}
            title={window === 'early' ? 'Điểm danh lúc ' + time(start - fiveMinutes) : window === 'late' ? 'Điểm danh · Trễ' : 'Điểm danh'}
            onPress={() => send.submit(async key => ({ checkIn: await checkIn(id, key) }))} />
        </>}
      {!send.busy && outcome && <>
        {early && member.checkIn && <View style={[styles.line, { justifyContent: 'center', flexWrap: 'wrap' }]}>
          <Text variant="secondary">Đã điểm danh lúc {time(member.checkIn.confirmedAt)}</Text>
          <Attendance checkIn={member.checkIn} showTime={false} />
        </View>}
        <Button title={early ? 'Rời sớm' : 'Báo kết quả'} variant={early ? 'dangerSoft' : 'primary'} onPress={() => setConfirm(outcome)} />
      </>}
      {confirm && confirm === outcome && <Sheet close={close}>
        <Text variant="titleSection">{early ? 'Rời sớm buổi học?' : 'Bạn đã học xong buổi này?'}</Text>
        <Text color="textMuted">{early ? 'Kết quả sẽ ghi là Rời sớm, không đổi được.' : 'Gửi rồi không đổi được.'}</Text>
        <Button variant={early ? 'danger' : 'primary'} title={early ? 'Rời sớm' : 'Học xong'} onPress={() => {
          close();
          send.submit(async key => ({ outcome: await reportOutcome(id, confirm, key) }));
        }} />
        <Button title={early ? 'Ở lại học tiếp' : 'Để sau'} variant="secondary" onPress={close} />
      </Sheet>}
      {send.errorSheet}
    </View>
  );
}
