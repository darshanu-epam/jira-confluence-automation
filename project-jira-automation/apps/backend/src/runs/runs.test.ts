import { describe, expect, it } from 'vitest';
import {
  InvalidRunTransitionError,
  assertTransition,
  isTerminal,
  type RunStatus,
} from './lifecycle.js';
import { InvalidAsOfError, computeReportingWindow, parseAsOf } from './reporting-window.js';

describe('run lifecycle', () => {
  it('allows the documented forward transitions', () => {
    expect(() => assertTransition('queued', 'running')).not.toThrow();
    expect(() => assertTransition('running', 'succeeded')).not.toThrow();
    expect(() => assertTransition('running', 'incomplete')).not.toThrow();
    expect(() => assertTransition('running', 'failed')).not.toThrow();
  });

  it('rejects skipping states and leaving terminal states', () => {
    expect(() => assertTransition('queued', 'succeeded')).toThrow(InvalidRunTransitionError);
    const terminal: RunStatus[] = ['succeeded', 'incomplete', 'failed'];
    for (const from of terminal) {
      expect(isTerminal(from)).toBe(true);
      expect(() => assertTransition(from, 'running')).toThrow(InvalidRunTransitionError);
    }
  });
});

describe('reporting window', () => {
  // Monday 2026-11-23 00:00 IST is 2026-11-22T18:30:00Z.
  it('starts at Monday 00:00 IST and ends at Friday 18:00 IST when asOf is later', () => {
    const window = computeReportingWindow(new Date('2026-11-27T12:00:00+05:30'));
    expect(window.start.toISOString()).toBe('2026-11-22T18:30:00.000Z');
    expect(window.end.toISOString()).toBe('2026-11-27T06:30:00.000Z');
  });

  it('ends at asOf when it falls before Friday 18:00 IST', () => {
    const asOf = new Date('2026-11-25T10:00:00+05:30');
    expect(computeReportingWindow(asOf).end.getTime()).toBe(asOf.getTime());
  });

  it('caps the window at Friday 18:00 IST for an asOf after the cutoff', () => {
    const window = computeReportingWindow(new Date('2026-11-27T19:00:00+05:30'));
    expect(window.end.toISOString()).toBe('2026-11-27T12:30:00.000Z');
  });

  it('includes the Friday 18:00 IST boundary and excludes one instant after it', () => {
    const atCutoff = computeReportingWindow(new Date('2026-11-27T18:00:00+05:30'));
    expect(atCutoff.end.toISOString()).toBe('2026-11-27T12:30:00.000Z');
  });

  it('shifts the previous window back seven days', () => {
    const window = computeReportingWindow(new Date('2026-11-27T12:00:00+05:30'));
    expect(window.previousStart.toISOString()).toBe('2026-11-15T18:30:00.000Z');
    expect(window.previousEnd.toISOString()).toBe('2026-11-20T06:30:00.000Z');
  });

  it('places a Sunday instant in the week that began the previous Monday', () => {
    const window = computeReportingWindow(new Date('2026-11-29T10:00:00+05:30'));
    expect(window.start.toISOString()).toBe('2026-11-22T18:30:00.000Z');
  });
});

describe('asOf validation', () => {
  const now = new Date('2026-11-30T12:00:00Z');

  it('accepts a timestamp with an explicit offset', () => {
    expect(parseAsOf('2026-11-25T10:00:00+05:30', now).toISOString()).toBe(
      '2026-11-25T04:30:00.000Z',
    );
  });

  it('rejects timestamps without an offset', () => {
    expect(() => parseAsOf('2026-11-25T10:00:00', now)).toThrow(InvalidAsOfError);
  });

  it('rejects malformed and future timestamps', () => {
    expect(() => parseAsOf('not-a-date+05:30', now)).toThrow(InvalidAsOfError);
    expect(() => parseAsOf('2026-12-01T00:00:00Z', now)).toThrow(/future/);
  });
});
