import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, spacing } from './theme';

type Props = { children: ReactNode; onPress?: () => void; separator?: boolean; separatorInset?: number };

export function Row({ children, onPress, separator = false, separatorInset = spacing.rowHorizontal }: Props) {
  return (
    <View>
      {onPress ? (
        <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.neutralSoft }]}>
          {children}
        </Pressable>
      ) : <View style={styles.row}>{children}</View>}
      {separator && <View style={[styles.separator, { marginLeft: separatorInset }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: spacing.touch, paddingVertical: spacing.rowVertical, paddingHorizontal: spacing.rowHorizontal, flexDirection: 'row', alignItems: 'center' },
  separator: { backgroundColor: colors.line, height: StyleSheet.hairlineWidth },
});
