import { Text } from './Text';

export function RequestFeedback({ error, slow, wakingUp }: { error?: string | null; slow?: boolean; wakingUp?: boolean }) {
  return (
    <>
      {error && <Text variant="secondary" color="danger" accessibilityLiveRegion="polite">{error}</Text>}
      {(wakingUp || slow) && <Text variant="secondary" color="textMuted" accessibilityLiveRegion="polite">
        {wakingUp ? 'Đang đánh thức máy chủ…' : 'Đang kết nối máy chủ…'}
      </Text>}
    </>
  );
}
