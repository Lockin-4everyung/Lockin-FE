import type { components } from '@/shared/api/schema';

export function normalizeUser(user: components['schemas']['UserProfileDto']) {
  // The REST API returns a nullable string even though Swagger describes an object.
  const displayName: unknown = user.displayName;
  return {
    ...user,
    displayName: typeof displayName === 'string' ? displayName.trim() || null : null,
  };
}
