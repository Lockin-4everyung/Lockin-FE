import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Modal, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useAuth } from '@/features/auth/AuthContext';
import { signOut } from '@/features/auth/signOut';
import { useReminderPrompt } from '@/features/reminders';
import { DisplayNameForm } from '@/features/users/DisplayNameForm';
import { normalizeUser } from '@/features/users/normalizeUser';
import { getMe } from '@/features/users/repository';
import { requestErrorMessage } from '@/shared/domain/errors';
import { Button, Group, Row, Screen, Text, colors, radius, spacing } from '@/shared/ui';
import { RequestFeedback } from '@/shared/ui/RequestFeedback';
import { useRequest, useSlowRequest } from '@/shared/ui/useRequest';
import { useReminderSetting } from './reminderSetting';

export function ProfileScreen() {
  const auth = useAuth();
  const queryClient = useQueryClient();
  const queryKey = ['me', auth.session?.user.id];
  const profile = useQuery({
    queryKey,
    queryFn: getMe,
    initialData: auth.session?.user,
    enabled: !!auth.session,
  });
  const slow = useSlowRequest(profile.isFetching);
  const reminder = useReminderSetting();
  const { permissionGranted } = useReminderPrompt();
  const logoutRequest = useRequest();
  const [editingName, setEditingName] = useState(false);

  if (!auth.session) return null;

  const user = normalizeUser(profile.data ?? auth.session.user);
  const initials = (user.displayName ?? user.email).trim().split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();

  function confirmLogout() {
    Alert.alert(
      'Đăng xuất?',
      reminder.enabled ? 'Máy này sẽ không nhắc giờ học nữa.' : undefined,
      [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Đăng xuất', style: 'destructive', onPress: () => void logoutRequest.run(signOut) },
      ],
      { cancelable: true },
    );
  }

  return (
    <Screen title="Hồ sơ" edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profile}>
          <View style={styles.avatar}><Text variant="titleScreen" color="primary">{initials}</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Sửa tên hiển thị" onPress={() => setEditingName(true)} style={styles.name}>
            <Text variant="titleScreen" style={{ textAlign: 'center', flexShrink: 1 }}>{user.displayName ?? 'Thêm tên hiển thị'}</Text>
            <Ionicons name="pencil" size={18} color={colors.textMuted} />
          </Pressable>
          <Text variant="body" color="textMuted" style={{ textAlign: 'center' }}>{user.email}</Text>
          <RequestFeedback error={profile.error ? requestErrorMessage(profile.error) : null} slow={slow} />
          {profile.error && <Button title="Thử lại" variant="secondary" onPress={() => void profile.refetch()} />}
        </View>

        <View>
          <Group title="Thông báo">
            <Row>
              <Text style={{ flex: 1 }}>Nhắc trước giờ học</Text>
              <Switch
                accessibilityLabel="Nhắc trước giờ học"
                value={reminder.enabled}
                onValueChange={reminder.setEnabled}
                disabled={reminder.pending}
                trackColor={{ true: colors.success, false: colors.disabledSurface }}
                thumbColor={colors.surface}
              />
            </Row>
          </Group>
          <Text variant="secondary" color="textMuted" style={styles.reminderHint}>10 phút trước giờ học</Text>
          {permissionGranted === false && (
            <View style={{ gap: 8, marginTop: 12 }}>
              <Text variant="secondary" color="warning">Thông báo đang bị tắt trong Cài đặt</Text>
              <Button title="Mở Cài đặt" variant="secondary" onPress={() => void Linking.openSettings()} />
            </View>
          )}
          <RequestFeedback error={reminder.error ? requestErrorMessage(reminder.error) : null} />
        </View>

        <Group>
          <Row onPress={logoutRequest.pending ? undefined : confirmLogout}>
            <Text color="danger">{logoutRequest.pending ? 'Đang đăng xuất…' : 'Đăng xuất'}</Text>
          </Row>
        </Group>
        <RequestFeedback error={logoutRequest.error} slow={logoutRequest.slow} />
      </ScrollView>

      {editingName && <Modal visible transparent animationType="fade" onRequestClose={() => setEditingName(false)}>
        <KeyboardAvoidingView style={styles.overlay} behavior="padding">
          <View style={styles.dialog}>
            <Text variant="titleScreen">Sửa tên</Text>
            <DisplayNameForm
              initialName={user.displayName ?? ''}
              title="Lưu"
              onCancel={() => setEditingName(false)}
              onSaved={async updated => {
                await auth.updateUser(updated);
                queryClient.setQueryData(queryKey, updated);
                setEditingName(false);
              }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.group, paddingTop: 20, paddingBottom: 24 },
  profile: { alignItems: 'center', marginBottom: 20, gap: 6 },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  name: { flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: spacing.touch },
  reminderHint: { paddingHorizontal: spacing.rowHorizontal, marginTop: -12 },
  overlay: { flex: 1, justifyContent: 'center', padding: spacing.content, backgroundColor: colors.scrim },
  dialog: { borderRadius: radius.group, backgroundColor: colors.canvas, padding: spacing.content, gap: 20 },
});
