import Ionicons from '@expo/vector-icons/Ionicons';
import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { colors, spacing } from './theme';

/** NetInfo feeds onlineManager in the root layout; TanStack refetches active queries when it turns online. */
export function useOnline() {
  return useSyncExternalStore(onlineManager.subscribe, () => onlineManager.isOnline());
}

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Ionicons name="cloud-offline-outline" size={16} color={colors.onPrimary} />
      <Text variant="caption" color="onPrimary">Không có mạng · đang xem dữ liệu đã tải</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    // Screen pads its content horizontally; the banner spans the full width under the status bar.
    paddingVertical: 6, marginHorizontal: -spacing.content, paddingHorizontal: spacing.content, backgroundColor: colors.neutral,
  },
});
