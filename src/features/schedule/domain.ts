export function isScheduleEmpty(sessionCount: number | undefined, invitationCount: number | undefined) {
  return sessionCount === 0 && invitationCount === 0;
}
