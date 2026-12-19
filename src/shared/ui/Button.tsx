import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';
import { Text } from './Text';
import { colors, radius, spacing } from './theme';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
};

export function Button({ title, variant = 'primary', loading, disabled, ...props }: Props) {
  const inactive = !!disabled || !!loading;
  const foreground = disabled ? 'disabledText' : variant === 'secondary' ? 'primary' : 'onPrimary';
  const background = variant === 'secondary' ? colors.neutralSoft : colors[variant];
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? title}
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: disabled ? colors.disabledSurface : pressed && variant === 'primary' ? colors.primaryPressed : background },
        pressed && variant !== 'primary' && { opacity: 0.8 },
      ]}
    >
      {loading ? <ActivityIndicator color={colors[foreground]} /> : <Text variant="bodyStrong" color={foreground}>{title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: spacing.buttonHeight, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
});
