import { Text as NativeText, type TextProps } from 'react-native';
import { colors, typography } from './theme';

type Props = TextProps & { variant?: keyof typeof typography; color?: keyof typeof colors };

export function Text({ variant = 'body', color = 'text', style, ...props }: Props) {
  return <NativeText {...props} style={[typography[variant], { color: colors[color] }, style]} />;
}
