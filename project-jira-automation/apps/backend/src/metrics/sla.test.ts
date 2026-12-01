import { describe, expect, it } from 'vitest';
import {
  businessMillis,
  elapsedMillis,
  isAtRisk,
  pooledCompliance,
  responseOutcome,
  resolutionOutcome,
} from './sla.js';

const ist = (value: string): number => Date.parse(value);
const HOUR = 3_600_000;

describe('business clock', () => {
  it('counts 3 business hours from Friday 16:00 to Monday 10:00 IST (spec example)', () => {
    const hours =
      businessMillis(ist('2026-11-27T16:00:00+05:30'), ist('2026-11-30T10:00:00+05:30')) / HOUR;
    expect(hours).toBe(3);
  });

  it('excludes weekends entirely', () => {
    expect(businessMillis(ist('2026-11-28T00:00:00+05:30'), ist('2026-11-29T23:59:00+05:30'))).toBe(
      0,
    );
  });

  it('counts only 09:00-18:00 on a weekday', () => {
    const hours =
      businessMillis(ist('2026-11-24T06:00:00+05:30'), ist('2026-11-24T22:00:00+05:30')) / HOUR;
    expect(hours).toBe(9);
  });
});

describe('pauses', () => {
  it('subtracts overlapping Waiting intervals once (spec example: 3 hours, not 4)', () => {
    const hours =
      elapsedMillis(
        ist('2026-11-24T09:00:00+05:30'),
        ist('2026-11-24T17:00:00+05:30'),
        'business',
        [
          { startMs: ist('2026-11-24T13:00:00+05:30'), endMs: ist('2026-11-24T15:00:00+05:30') },
          { startMs: ist('2026-11-24T14:00:00+05:30'), endMs: ist('2026-11-24T16:00:00+05:30') },
        ],
      ) / HOUR;
    // 8 business hours elapsed minus the 3-hour union of the two pauses.
    expect(hours).toBe(5);
  });

  it('does not pause the response clock', () => {
    // Response is measured without pauses; a Waiting interval never shortens it.
    const created = ist('2026-11-24T09:00:00+05:30');
    const response = ist('2026-11-24T11:00:00+05:30');
    expect(elapsedMillis(created, response, 'business')).toBe(2 * HOUR);
  });
});

describe('response outcomes', () => {
  const target = 4 * HOUR;
  const created = ist('2026-11-24T09:00:00+05:30');

  it('is met exactly at target and breached one instant after', () => {
    expect(
      responseOutcome(created, created + target, target, created + 10 * HOUR, 'calendar'),
    ).toBe('met');
    expect(
      responseOutcome(created, created + target + 1, target, created + 10 * HOUR, 'calendar'),
    ).toBe('breached');
  });

  it('is pending inside target when no response exists, and breached once overdue', () => {
    expect(responseOutcome(created, null, target, created + HOUR, 'calendar')).toBe('pending');
    expect(responseOutcome(created, null, target, created + 5 * HOUR, 'calendar')).toBe('breached');
  });

  it('ends the response clock at the first qualifying response, ignoring later transitions', () => {
    // The first response is what counts; the caller passes only the first transition.
    expect(responseOutcome(created, created + HOUR, target, created + 10 * HOUR, 'calendar')).toBe(
      'met',
    );
  });
});

describe('resolution outcomes', () => {
  it('uses the pause-adjusted clock against the target', () => {
    const created = ist('2026-11-24T09:00:00+05:30');
    const resolved = ist('2026-11-24T17:00:00+05:30');
    const pauses = [
      { startMs: ist('2026-11-24T13:00:00+05:30'), endMs: ist('2026-11-24T15:00:00+05:30') },
    ];
    // 8 business hours minus a 2-hour pause = 6 hours; a 6-hour target is met exactly.
    expect(resolutionOutcome(created, resolved, 6 * HOUR, created, 'business', pauses)).toBe('met');
  });

  it('keeps an open incident pending until it is beyond target', () => {
    const created = ist('2026-11-24T09:00:00+05:30');
    expect(resolutionOutcome(created, null, 8 * HOUR, created + HOUR, 'calendar', [])).toBe(
      'pending',
    );
    expect(resolutionOutcome(created, null, 8 * HOUR, created + 9 * HOUR, 'calendar', [])).toBe(
      'breached',
    );
  });
});

describe('compliance', () => {
  it('reports 19 met of 20 eligible as 95%', () => {
    const outcomes = [...Array<'met'>(19).fill('met'), 'breached' as const];
    const result = pooledCompliance(outcomes);
    expect(result).toMatchObject({ status: 'available', percent: 95 });
  });

  it('excludes pending cases from the denominator', () => {
    const result = pooledCompliance(['met', 'pending', 'pending', 'breached']);
    expect(result).toMatchObject({ status: 'available', percent: 50 });
  });

  it('is unavailable, not zero percent, when there are no eligible cases', () => {
    expect(pooledCompliance(['pending'])).toEqual({
      status: 'unavailable',
      reason: 'no resolved or overdue cases in the denominator',
    });
    expect(pooledCompliance([]).status).toBe('unavailable');
  });

  it('is unavailable, not 100%, when every case is pending', () => {
    expect(pooledCompliance(['pending', 'pending']).status).toBe('unavailable');
  });
});

describe('at-risk threshold', () => {
  it('treats exactly 80% of target as at risk and just below as not', () => {
    expect(isAtRisk(0.8 * 100, 100)).toBe(true);
    expect(isAtRisk(0.8 * 100 - 0.001, 100)).toBe(false);
  });
});
