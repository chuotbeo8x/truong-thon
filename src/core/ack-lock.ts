import { LIMITS } from './limits';

const LOCK_MS = LIMITS.ackLockMinutes * 60_000;

/**
 * After 5 wrong tries inside 10 minutes, a household waits 10 minutes from the last wrong try.
 * The database enforces the same rule; this copy lets the screen say how long to wait.
 */
export function ackLockedUntil(failedAt: readonly Date[], now: Date): Date | null {
  const recent = failedAt
    .filter((at) => now.getTime() - at.getTime() < LOCK_MS)
    .sort((a, b) => a.getTime() - b.getTime());
  if (recent.length < LIMITS.ackMaxFails) return null;
  const last = recent[recent.length - 1];
  return new Date(last.getTime() + LOCK_MS);
}
