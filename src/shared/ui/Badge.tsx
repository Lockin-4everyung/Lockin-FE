import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { Text } from './Text';
import { colors } from './theme';

type Props = { icon: ComponentProps<typeof Ionicons>['name']; label: string; color?: keyof typeof colors };

export function Badge({ icon, label, color = 'neutral' }: Props) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Ionicons name={icon} size={16} color={colors[color]} />
      <Text variant="secondaryStrong" color={color}>{label}</Text>
    </View>
  );
}
