import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '@/shared/api/client';
import { errorKind, requestErrorMessage, retryable } from '@/shared/domain/errors';
import { Button, Text, colors, radius, spacing, typography } from '@/shared/ui';
import { command } from './data';

export const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  input: {
    ...typography.body, color: colors.text, minHeight: spacing.buttonHeight, backgroundColor: colors.surface,
    paddingHorizontal: spacing.rowHorizontal, paddingVertical: 12, borderRadius: radius.group,
  },
  footer: {
    backgroundColor: colors.surface, padding: 12, paddingHorizontal: spacing.content,
    marginHorizontal: -spacing.content, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line,
  },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.neutralSoft },
  link: { minHeight: spacing.touch, minWidth: spacing.touch, alignItems: 'center', justifyContent: 'center' },
});

export function Header({ title, onBack, cancel, action }: {
  title: string; onBack: () => void; cancel?: boolean; action?: ReactNode;
}) {
  return (
    <View style={[styles.line, { minHeight: 68, marginBottom: 12 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={cancel ? 'Hủy' : 'Quay lại'} onPress={onBack} style={styles.link}>
        {cancel ? <Text color="primary">Hủy</Text> : <Ionicons name="arrow-back" size={25} color={colors.text} />}
      </Pressable>
      <Text variant="titleNav" accessibilityRole="header" style={styles.grow}>{title}</Text>
      {action}
    </View>
  );
}

export function Sheet({ children, close }: { children: ReactNode; close: () => void }) {
  return (
    <Modal transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Đóng" style={styles.grow} onPress={close} />
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '90%' }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16, padding: spacing.content }}>
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function useCommand<T>(onSuccess: (data: T) => void, onError?: (code: string) => void) {
  const mutation = useMutation({
    mutationFn: (run: () => Promise<T>) => run(),
    onSuccess,
    onError(error) {
      const code = error instanceof ApiError ? error.code : 'INTERNAL_ERROR';
      // Offline and server failures keep the sheet so the user can resend with the same Idempotency-Key.
      if (!retryable(error)) onError?.(code);
    },
  });
  const retry = mutation.variables;
  const show = mutation.isError && (!onError || retryable(mutation.error));
  return {
    busy: mutation.isPending,
    submit(send: (key: string) => Promise<T>) {
      mutation.mutate(command(send));
    },
    errorSheet: show && retry && (
      <Sheet close={mutation.reset}>
        <Text variant="titleScreen">Gửi không được</Text>
        <Text color="textMuted">{errorKind(mutation.error) === 'offline' ? 'Kiểm tra kết nối rồi thử lại.' : requestErrorMessage(mutation.error)}</Text>
        <Button title="Thử lại" onPress={() => mutation.mutate(retry)} />
        <Button title="Hủy" variant="secondary" onPress={mutation.reset} />
      </Sheet>
    ),
  };
}
