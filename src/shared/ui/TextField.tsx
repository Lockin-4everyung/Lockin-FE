import { TextInput, StyleSheet, type TextInputProps } from 'react-native';
import { colors, radius, spacing, typography } from './theme';

export function TextField({ style, ...props }: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={colors.placeholder}
      selectionColor={colors.primary}
      {...props}
      style={[styles.input, style]}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    ...typography.body,
    color: colors.text,
    backgroundColor: colors.surface,
    borderRadius: radius.group,
    borderWidth: 1,
    borderColor: colors.line,
    minHeight: spacing.buttonHeight,
    paddingHorizontal: spacing.rowHorizontal,
    paddingVertical: spacing.rowVertical,
  },
});
