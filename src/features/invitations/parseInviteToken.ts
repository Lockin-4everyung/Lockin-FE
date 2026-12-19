export function parseInviteToken(text: string): string | null {
  const value = text.trim();
  const tokenPattern = /^[A-Za-z0-9._~-]+$/;
  if (tokenPattern.test(value)) return value;

  try {
    // React Native's URL polyfill only parses host/path for HTTP(S) URLs.
    const link = value.match(/^(lockin|exp|https):\/\/([^/?#\s]+)(\/[^?#\s]*)?(?:[?#].*)?$/i);
    if (!link) return null;
    const [, scheme, host, pathname = ''] = link;
    const path = scheme.toLowerCase() === 'lockin' && host.toLowerCase() === 'invite' ? '/invite' + pathname : pathname;
    const segment = path.match(/(?:^|\/)invite\/([^/]+)\/?$/)?.[1];
    if (!segment) return null;
    const token = decodeURIComponent(segment);
    return tokenPattern.test(token) ? token : null;
  } catch {
    return null;
  }
}
