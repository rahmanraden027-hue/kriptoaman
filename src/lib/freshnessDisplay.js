/**
 * Only display an age when the originating data timestamp is valid and the
 * backend/cache reports a nonnegative finite age. Never interpret null as 0 ms.
 * This helper is purely presentational; it must not assign LIVE status.
 */
export function formatFreshnessAge(ageMs, timestamp) {
  if (timestamp == null || timestamp === '' || ageMs == null || ageMs === '') return null;
  const time = new Date(timestamp).getTime();
  const age = Number(ageMs);
  if (!Number.isFinite(time) || time <= 0 || !Number.isFinite(age) || age < 0) return null;
  if (age < 60_000) return '<1m';
  if (age < 3_600_000) return Math.floor(age / 60_000) + 'm';
  return Math.floor(age / 3_600_000) + 'h';
}
