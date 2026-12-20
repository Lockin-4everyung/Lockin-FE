import Ionicons from '@expo/vector-icons/Ionicons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { serverNow } from '@/shared/api/client';
import { errorMessage } from '@/shared/domain/errors';
import { Button, Group, Row, Screen, Text, Toast, colors, radius, sessionColors } from '@/shared/ui';
import { createCommitment, detailQuery, upcomingQuery, updateCommitment, type Commitment, type Create } from './data';
import { changes, dayKey, dayLabel, endAfter, initialTimes, invitees, moveStart, time, timezone } from './domain';
import { EmailList } from './EmailList';
import { Header, styles, useCommand } from './ui';

const palette = ['Xanh dương', 'Đỏ', 'Cam', 'Xanh lá', 'Xanh ngọc', 'Tím', 'Hồng'];

function FieldIcon({ name }: { name: 'calendar' | 'time' | 'color-palette' }) {
  const backgroundColor = { calendar: sessionColors.red, time: sessionColors.orange, 'color-palette': sessionColors.purple }[name];
  return (
    <View style={{ padding: 6, borderRadius: 8, backgroundColor, marginRight: 12 }}>
      <Ionicons name={name} size={18} color={colors.surface} />
    </View>
  );
}

type Props = { close: () => void; source?: Commitment };

export function CommitmentForm({ close, source }: Props) {
  const edit = source?.effectiveStatus === 'cancelled' ? undefined : source;
  const client = useQueryClient();
  const schedule = useQuery({ ...upcomingQuery, enabled: false });
  const now = +serverNow();
  const [initial] = useState(() => edit
    ? { start: Date.parse(edit.startsAt), end: Date.parse(edit.endsAt) }
    : initialTimes(now));
  const [times, setTimes] = useState(initial);
  const { start, end } = times;
  const [purpose, setPurpose] = useState(source?.purpose ?? '');
  const [color, setColor] = useState(source?.color ?? (edit ? undefined : sessionColors.blue));
  const [emails, setEmails] = useState(() => {
    if (!source) return [];
    // shortcut: older cancellations lack removal timestamps, review up to three addresses until the API provides them.
    const list = edit ? invitees(edit) : source.invitations ?? [];
    return [...new Set(list.map(i => i.targetEmail))].slice(-3);
  });
  const [stepTwo, setStepTwo] = useState(false);
  const [, refreshClock] = useState(0);
  const send = useCommand<Commitment>(result => {
    client.setQueryData(detailQuery(result.id).queryKey, result);
    void client.invalidateQueries({ queryKey: ['schedule'] });
    close();
    if (edit) Toast('Đã lưu');
    else {
      router.push({ pathname: '/commitments/[id]', params: { id: result.id, sent: '1' } });
    }
  }, !edit ? undefined : code => {
    if (code === 'VERSION_CONFLICT' || code === 'WINDOW_CLOSED') {
      void client.invalidateQueries({ queryKey: detailQuery(edit.id).queryKey });
      close();
    }
    Toast(code === 'WINDOW_CLOSED' ? 'Đã quá giờ sửa buổi học' : errorMessage(code));
  });

  const draft: Create = {
    purpose: purpose.trim(), startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString(),
    color, displayTimezone: timezone, inviteeEmails: emails,
  };
  const patch = edit && changes(edit, draft);
  const dirty = patch ? Object.keys(patch).length > 1 : !!purpose || times !== initial || color !== sessionColors.blue;
  const overlap = schedule.data?.items.find(i => i.id !== edit?.id && i.effectiveStatus !== 'cancelled'
    && Date.parse(i.startsAt) < end && Date.parse(i.endsAt) > start);
  const startError = start <= now && 'Giờ bắt đầu đã qua';
  const endError = end <= start && 'Giờ kết thúc phải sau giờ bắt đầu';
  const canSubmit = draft.purpose && !startError && !endError && (!edit || dirty) && (!(edit || stepTwo) || emails.length);

  function back() {
    if (send.busy) return;
    if (stepTwo) return setStepTwo(false);
    if (!dirty) return close();
    Alert.alert('Bỏ bản nháp?', undefined, [
      { text: 'Tiếp tục chỉnh', style: 'cancel' },
      { text: 'Bỏ bản nháp', style: 'destructive', onPress: close },
    ]);
  }

  function submit() {
    Keyboard.dismiss();
    if (start <= +serverNow()) {
      refreshClock(n => n + 1);
      setStepTwo(false);
      return;
    }
    if (edit && patch) {
      const save = () => send.submit(key => updateCommitment(edit.id, patch, key));
      if (!patch.startsAt && !patch.endsAt) return save();
      return Alert.alert('Đổi giờ?', 'Mọi người sẽ được báo giờ mới.', [
        { text: 'Hủy', style: 'cancel' }, { text: 'Lưu', onPress: save },
      ]);
    }
    if (!stepTwo) return setStepTwo(true);
    send.submit(key => createCommitment(draft, key));
  }

  function pick(field: 'date' | 'start' | 'end') {
    Keyboard.dismiss();
    DateTimePickerAndroid.open({
      mode: field === 'date' ? 'date' : 'time',
      value: new Date(field === 'end' ? end : start),
      minimumDate: field === 'date' ? serverNow() : undefined,
      is24Hour: true, timeZoneName: timezone,
      onValueChange: (_, value) => {
        const next = value.setUTCSeconds(0, 0);
        setTimes(field === 'end' ? { start, end: endAfter(start, next) } : moveStart(times, next));
      },
      onError: () => Toast('Không mở được bộ chọn ngày giờ'),
    });
  }

  const fields = [
    ['date', 'Ngày', dayLabel(start, now), false],
    ['start', 'Bắt đầu', time(start), startError],
    ['end', 'Kết thúc', time(end) + (dayKey(end) !== dayKey(start) ? ' (+1 ngày)' : ''), endError],
  ] as const;
  const title = edit ? 'Sửa buổi học' : stepTwo ? 'Mời bạn' : 'Tạo buổi học';
  const action = edit ? 'Lưu' : stepTwo ? 'Tạo buổi học' : 'Tiếp tục';
  return (
    <Modal animationType="slide" onRequestClose={back}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Screen>
          <Header title={title} onBack={back} cancel={!stepTwo} />
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} pointerEvents={send.busy ? 'none' : 'auto'}>
            {!stepTwo && <>
              <Text variant="secondaryStrong" style={{ marginBottom: 8 }}>Nội dung học</Text>
              <Group>
                <TextInput value={purpose} onChangeText={setPurpose} maxLength={200} multiline
                  accessibilityLabel="Nội dung học" placeholder="Ví dụ: Ôn Giải tích 2" placeholderTextColor={colors.placeholder}
                  style={styles.input} />
              </Group>
              <Group>
                {fields.map(([field, label, value, error]) => (
                  <View key={field}>
                    <Row onPress={() => pick(field)} separator={field !== 'end'} separatorInset={58}>
                      <FieldIcon name={field === 'date' ? 'calendar' : 'time'} />
                      <Text style={styles.grow}>{label}</Text>
                      <Text style={{ backgroundColor: colors.neutralSoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill }}>
                        {value}
                      </Text>
                    </Row>
                    {!!error && <Text variant="secondary" color="danger" style={{ marginHorizontal: 16, marginBottom: 10 }}>{error}</Text>}
                  </View>
                ))}
              </Group>
              {!!overlap && <Text color="warning" variant="secondary" style={{ marginBottom: 16 }}>Trùng giờ với “{overlap.purpose}”</Text>}
              <Group>
                <Row><FieldIcon name="color-palette" /><Text>Màu</Text></Row>
                <View style={{ flexDirection: 'row', paddingHorizontal: 8, paddingBottom: 12 }}>
                  {Object.values(sessionColors).map((value, i) => (
                    <Pressable key={value} accessibilityRole="radio" accessibilityLabel={palette[i]} accessibilityState={{ checked: value === color }}
                      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48 }} onPress={() => setColor(value)}>
                      <View style={{ padding: 2, borderRadius: 20, borderWidth: 2, borderColor: color === value ? colors.primaryPressed : colors.surface }}>
                        <View style={{ backgroundColor: value, width: 26, height: 26, borderRadius: 13 }} />
                      </View>
                    </Pressable>
                  ))}
                </View>
              </Group>
            </>}
            {stepTwo && startError && <Text color="danger">{startError}. Quay lại để đổi giờ.</Text>}
            {stepTwo && source && <Text color="warning" style={{ marginBottom: 12 }}>Kiểm tra lại danh sách trước khi mời nhé.</Text>}
            {(stepTwo || edit) && <EmailList emails={emails} change={setEmails} />}
          </ScrollView>
          <View style={styles.footer}>
            <Button title={send.busy ? 'Đang gửi…' : action} disabled={send.busy || !canSubmit} onPress={submit} />
          </View>
          {send.errorSheet}
        </Screen>
      </KeyboardAvoidingView>
    </Modal>
  );
}
