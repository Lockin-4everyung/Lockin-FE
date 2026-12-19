import { parseInviteToken } from './parseInviteToken';

test.each([
  'mock_token-123',
  ' lockin://invite/mock_token-123 ',
  'exp://127.0.0.1:8084/--/invite/mock_token-123',
  'https://lockin.example/invite/mock_token-123?source=share',
])('parses supported invite text %s', text => {
  expect(parseInviteToken(text)).toBe('mock_token-123');
});

test.each(['', 'not an invitation', 'https://lockin.example/other/123', 'https://lockin.example/invite/a%2Fb', 'http://example.test/invite/token'])(
  'rejects malformed invite text %s',
  text => expect(parseInviteToken(text)).toBeNull(),
);
