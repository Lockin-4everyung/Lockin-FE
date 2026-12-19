import { Text } from './Text';

export function RequestFeedback({ error, slow }: { error?: string | null; slow?: boolean }) {
  return (
    <>
      {error && <Text variant="secondary" color="danger" accessibilityLiveRegion="polite">{error}</Text>}
      {slow && <Text variant="secondary" color="textMuted" accessibilityLiveRegion="polite">Đang kết nối máy chủ…</Text>}
    </>
  );
}
