import { Screen, Text } from '@/shared/ui';

export function HistoryScreen() {
  return (
    <Screen title="Lịch sử" edges={['top', 'left', 'right']}>
      <Text color="textMuted">Lịch sử buổi học sẽ xuất hiện ở đây.</Text>
    </Screen>
  );
}
