import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { loadErrorText, type ErrorKind } from '@/shared/domain/errors';
import { Button } from './Button';
import { Text } from './Text';
import { colors, spacing } from './theme';

type Icon = ComponentProps<typeof Ionicons>['name'];
type Action = { title: string; onPress: () => void };

/** Shared empty and error layout: icon, title, description and up to two buttons. */
export function StateView({ icon, title, description, action, secondary }: {
  icon: Icon; title: string; description?: string; action?: Action; secondary?: Action;
}) {
  return (
    <View style={styles.state}>
      <View style={styles.icon}><Ionicons name={icon} size={36} color={colors.neutral} /></View>
      <Text variant="titleSection" style={styles.center} accessibilityRole="header">{title}</Text>
      {!!description && <Text color="textMuted" style={styles.center}>{description}</Text>}
      {action && <Button title={action.title} onPress={action.onPress} />}
      {secondary && <Button title={secondary.title} variant="secondary" onPress={secondary.onPress} />}
    </View>
  );
}

export const EmptyState = StateView;

const icons: Record<ErrorKind, Icon> = {
  offline: 'cloud-offline-outline',
  server: 'server-outline',
  notFound: 'search-outline',
  auth: 'lock-closed-outline',
  other: 'alert-circle-outline',
};

export function ErrorState({ error, offline, onRetry }: { error: unknown; offline?: boolean; onRetry: () => void }) {
  const { kind, title, description } = loadErrorText(error, offline);
  return <StateView icon={icons[kind]} title={title} description={description} action={{ title: 'Thử lại', onPress: onRetry }} />;
}

export function LoadingState({ slow }: { slow: boolean }) {
  return (
    <View style={styles.state}>
      <ActivityIndicator size="large" color={colors.primary} />
      {slow && <>
        <Text variant="bodyStrong" style={styles.center} accessibilityLiveRegion="polite">Đang kết nối máy chủ…</Text>
        <Text variant="secondary" color="textMuted" style={styles.center}>Máy chủ có thể mất tới một phút để khởi động.</Text>
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  state: { flexGrow: 1, justifyContent: 'center', alignItems: 'stretch', gap: 12, paddingVertical: 48, paddingHorizontal: spacing.rowHorizontal },
  icon: {
    alignSelf: 'center', width: 72, height: 72, borderRadius: 36, marginBottom: 4,
    backgroundColor: colors.neutralSoft, alignItems: 'center', justifyContent: 'center',
  },
  center: { textAlign: 'center' },
});
