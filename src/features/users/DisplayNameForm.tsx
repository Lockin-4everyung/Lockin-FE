import { useRef, useState } from 'react';
import { View } from 'react-native';
import { createIdempotencyKey } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';
import { Button, Text } from '@/shared/ui';
import { TextField } from '@/shared/ui/TextField';
import { RequestFeedback } from '@/shared/ui/RequestFeedback';
import { useRequest } from '@/shared/ui/useRequest';
import { updateMe } from './repository';

type Props = {
  initialName?: string;
  title?: string;
  onSaved: (user: components['schemas']['UserProfileDto']) => Promise<void>;
  onCancel?: () => void;
};

export function DisplayNameForm({ initialName = '', title = 'Tiếp tục', onSaved, onCancel }: Props) {
  const [name, setName] = useState(initialName);
  const request = useRequest();
  const operation = useRef<{ name: string; key: string } | null>(null);
  const trimmed = name.trim();

  function submit() {
    if (!trimmed) return;
    void request.run(async () => {
      if (operation.current?.name !== trimmed) operation.current = { name: trimmed, key: createIdempotencyKey() };
      const updated = await updateMe({ displayName: trimmed }, operation.current.key);
      await onSaved(updated);
    });
  }

  return (
    <View style={{ gap: 12 }}>
      <Text variant="secondaryStrong">Tên hiển thị</Text>
      <TextField
        accessibilityLabel="Tên hiển thị"
        placeholder="Nhập tên của bạn"
        autoFocus
        autoComplete="name"
        autoCapitalize="words"
        value={name}
        maxLength={80}
        editable={!request.pending}
        onChangeText={value => { setName(value); request.clearError(); }}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <Text variant="secondary" color="textMuted">Bạn bè sẽ thấy tên này</Text>
      <RequestFeedback error={request.error} slow={request.slow} />
      <Button title={title} loadingTitle="Đang lưu…" loading={request.pending} disabled={!trimmed} onPress={submit} />
      {onCancel && <Button title="Hủy" variant="secondary" disabled={request.pending} onPress={onCancel} />}
    </View>
  );
}
