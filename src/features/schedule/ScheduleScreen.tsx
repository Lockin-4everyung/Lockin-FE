import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';
import { Screen, Toast, colors, radius, spacing } from '@/shared/ui';

export function ScheduleScreen() {
  return (
    <Screen title="Lịch" edges={['top', 'left', 'right']} action={
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tạo buổi học"
        onPress={() => Toast('Tính năng đang được phát triển')}
        style={({ pressed }) => ({
          width: spacing.touch, height: spacing.touch, borderRadius: radius.pill,
          alignItems: 'center', justifyContent: 'center',
          backgroundColor: pressed ? colors.neutralSoft : colors.surface,
        })}
      >
        <Ionicons name="add" size={26} color={colors.primaryPressed} />
      </Pressable>
    } />
  );
}
