// SLA calculations. Pure functions: callers pass normalized incidents, the evaluation time, and
// configured targets. Times are compared as unrounded millisecond values; display rounding
// happens only in the presentation layer.

export type SlaPriority = 'P1' | 'P2' | 'P3' | 'P4';
export type ClockKind = 'calendar' | 'business';

export interface SlaTarget {
  responseMinutes: number;
  resolutionMinutes: number;
  clock: ClockKind;
}

// Business clock: Monday to Friday, 09:00 to 18:00 IST. Holidays are not excluded unless an
// approved calendar is configured; that is a production input, so it is not hard-coded here.
export const BUSINESS_START_HOUR = 9;
export const BUSINESS_END_HOUR = 18;
const IST_OFFSET_MS = 330 * 60 * 1000;
const HOUR_MS = 3_600_000;

// Milliseconds of business time between two instants, in IST wall-clock terms.
export const businessMillis = (fromMs: number, toMs: number): number => {
  if (toMs <= fromMs) return 0;
  let total = 0;
  const dayMs = 24 * HOUR_MS;
  // Walk IST calendar days that overlap the interval.
  const firstDay = Math.floor((fromMs + IST_OFFSET_MS) / dayMs);
  const lastDay = Math.floor((toMs + IST_OFFSET_MS) / dayMs);
  for (let day = firstDay; day <= lastDay; day += 1) {
    const dayStartUtc = day * dayMs - IST_OFFSET_MS;
    const weekday = new Date(dayStartUtc + IST_OFFSET_MS).getUTCDay(); // 0 Sun .. 6 Sat
    if (weekday === 0 || weekday === 6) continue;
    const openMs = dayStartUtc + BUSINESS_START_HOUR * HOUR_MS;
    const closeMs = dayStartUtc + BUSINESS_END_HOUR * HOUR_MS;
    const overlap = Math.min(toMs, closeMs) - Math.max(fromMs, openMs);
    if (overlap > 0) total += overlap;
  }
  return total;
};

// Elapsed time on a clock between two instants, minus any excluded pause intervals.
// Overlapping pauses count once: they are merged before subtraction.
export const elapsedMillis = (
  fromMs: number,
  toMs: number,
  clock: ClockKind,
  pauses: readonly { startMs: number; endMs: number }[] = [],
): number => {
  const measure = (start: number, end: number) =>
    clock === 'business' ? businessMillis(start, end) : Math.max(0, end - start);

  const clipped = pauses
    .map((pause) => ({
      startMs: Math.max(pause.startMs, fromMs),
      endMs: Math.min(pause.endMs, toMs),
    }))
    .filter((pause) => pause.endMs > pause.startMs)
    .sort((a, b) => a.startMs - b.startMs);

  // Merge overlapping pause intervals so each stretch of time is excluded once.
  const merged: { startMs: number; endMs: number }[] = [];
  for (const pause of clipped) {
    const last = merged[merged.length - 1];
    if (last && pause.startMs <= last.endMs) {
      last.endMs = Math.max(last.endMs, pause.endMs);
    } else {
      merged.push({ ...pause });
    }
  }

  let total = measure(fromMs, toMs);
  for (const pause of merged) {
    total -= measure(pause.startMs, pause.endMs);
  }
  return Math.max(0, total);
};

export type SlaOutcome = 'met' | 'breached' | 'pending';

// Response: met when the first qualifying transition is at or before target; breached when it is
// after target or still absent after target; pending when absent and still within target.
export const responseOutcome = (
  createdMs: number,
  firstResponseMs: number | null,
  targetMs: number,
  evaluationMs: number,
  clock: ClockKind,
): SlaOutcome => {
  if (firstResponseMs !== null) {
    return elapsedMillis(createdMs, firstResponseMs, clock) <= targetMs ? 'met' : 'breached';
  }
  return elapsedMillis(createdMs, evaluationMs, clock) > targetMs ? 'breached' : 'pending';
};

// Resolution: pauses are subtracted; blocked time is not paused (callers pass only Waiting pauses).
export const resolutionOutcome = (
  createdMs: number,
  resolvedMs: number | null,
  targetMs: number,
  evaluationMs: number,
  clock: ClockKind,
  pauses: readonly { startMs: number; endMs: number }[],
): SlaOutcome => {
  if (resolvedMs !== null) {
    return elapsedMillis(createdMs, resolvedMs, clock, pauses) <= targetMs ? 'met' : 'breached';
  }
  return elapsedMillis(createdMs, evaluationMs, clock, pauses) > targetMs ? 'breached' : 'pending';
};

// Pooled compliance across all cases of one priority, or overall. Pending cases are excluded.
// A zero denominator is unavailable, never zero percent.
export type Compliance =
  | { status: 'available'; percent: number; met: number; breached: number }
  | { status: 'unavailable'; reason: string };

export const pooledCompliance = (outcomes: readonly SlaOutcome[]): Compliance => {
  const met = outcomes.filter((outcome) => outcome === 'met').length;
  const breached = outcomes.filter((outcome) => outcome === 'breached').length;
  const denominator = met + breached;
  if (denominator === 0) {
    return { status: 'unavailable', reason: 'no resolved or overdue cases in the denominator' };
  }
  return { status: 'available', percent: (met / denominator) * 100, met, breached };
};

// At risk: unrounded resolution elapsed time is at least 80% of the applicable target.
export const isAtRisk = (elapsedMs: number, targetMs: number): boolean =>
  elapsedMs >= 0.8 * targetMs;
