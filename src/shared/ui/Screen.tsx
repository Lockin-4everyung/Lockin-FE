import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { OfflineBanner } from './OfflineBanner';
import { Text } from './Text';
import { colors, spacing } from './theme';

type Props = {
  children?: ReactNode;
  title?: string;
  action?: ReactNode;
  edges?: Edge[];
};

export function Screen({ children, title, action, edges = ['top', 'left', 'right', 'bottom'] }: Props) {
  return (
    <SafeAreaView edges={edges} style={styles.screen}>
      {edges.includes('top') && <OfflineBanner />}
      {title && (
        <View style={styles.header}>
          <Text variant="titleLarge" accessibilityRole="header">{title}</Text>
          {action}
        </View>
      )}
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas, paddingHorizontal: spacing.content },
  header: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.groupTitle,
  },
});
