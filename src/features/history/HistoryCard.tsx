import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Text, colors, radius, sessionColors, spacing } from '@/shared/ui';
import { formatVietnamDay, formatVietnamWeekday } from '@/shared/domain/vietnamTime';
import type { HistoryItem } from './repository';

export function HistoryCard({ item, onPress }: { item: HistoryItem; onPress: () => void }) {
  const cancelled = item.effectiveStatus === 'cancelled';
  const confirmed = item.attendanceState === 'confirmed' || !!item.myCheckIn;
  const late = item.myCheckIn?.classification === 'late';
  const complete = item.outcomeState === 'completed';
  const left = item.outcomeState === 'left_early';
  const color: unknown = item.color;
  const dotColor = cancelled ? colors.neutral : typeof color === 'string' && /^#[\da-f]{6}$/i.test(color) ? color : sessionColors.blue;

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.75 }]}>
      <View style={styles.date}>
        <Text variant="secondary" color="textMuted">{formatVietnamDay(item.startsAt)}</Text>
        <Text variant="caption" color="textMuted">{formatVietnamWeekday(item.startsAt)}</Text>
      </View>
      <View style={styles.body}>
        <View style={styles.title}>
          <View style={[styles.dot, { backgroundColor: dotColor }]} />
          <Text variant="bodyStrong" color={cancelled ? 'textMuted' : 'text'} style={{ flex: 1 }}>{item.purpose}</Text>
        </View>
        <View style={styles.badges}>
          {cancelled ? <Badge icon="remove-circle-outline" label="Đã hủy" /> : (
            <>
              <Badge icon={confirmed ? late ? 'time-outline' : 'checkmark-circle' : 'remove-circle-outline'} label={confirmed ? late ? 'Trễ' : 'Đúng giờ' : 'Chưa điểm danh'} color={confirmed ? late ? 'warning' : 'success' : 'neutral'} />
              <Badge icon={complete ? 'checkmark-circle' : 'remove-circle-outline'} label={complete ? 'Học xong' : left ? 'Rời sớm' : 'Chưa báo kết quả'} color={complete ? 'success' : 'neutral'} />
            </>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.group, flexDirection: 'row', padding: spacing.rowHorizontal, gap: 12 },
  date: { width: 46, gap: 2 },
  body: { flex: 1, gap: 8 },
  title: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingLeft: 16 },
});
