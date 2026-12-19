import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { colors, radius, spacing } from './theme';

export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      {title && <Text variant="titleSection" style={styles.title}>{title}</Text>}
      <View style={styles.surface}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { marginBottom: spacing.group },
  title: { marginBottom: spacing.groupTitle },
  surface: { backgroundColor: colors.surface, borderRadius: radius.group, overflow: 'hidden' },
});
