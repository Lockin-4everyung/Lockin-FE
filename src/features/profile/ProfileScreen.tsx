import { Screen, Text } from '@/shared/ui';

export function ProfileScreen() {
  return (
    <Screen title="Hồ sơ" edges={['top', 'left', 'right']}>
      <Text color="textMuted">Thông tin hồ sơ sẽ xuất hiện ở đây.</Text>
    </Screen>
  );
}
