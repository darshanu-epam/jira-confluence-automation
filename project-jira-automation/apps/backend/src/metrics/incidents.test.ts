import { describe, expect, it } from 'vitest';
import type { NormalizedIssue } from '../integrations/jira/normalize.js';
import { calculateIncidentMetrics, type Window } from './incidents.js';

// Window from the spec: Monday 2026-11-23 00:00 IST through Friday 2026-11-27 18:00 IST.
const window: Window = {
  start: new Date('2026-11-22T18:30:00Z'),
  end: new Date('2026-11-27T12:30:00Z'),
};

const doneNames = new Set(['Done', 'Resolved', 'Closed']);
const activeNames = new Set(['To Do', 'In Progress', 'Waiting for customer']);

const incident = (overrides: Partial<NormalizedIssue> & { key: string }): NormalizedIssue => ({
  category: 'incident',
  priority: 'P2',
  statusGroup: 'todo',
  statusName: 'To Do',
  createdAt: '2026-11-23T09:00:00+05:30',
  resolvedAt: null,
  assigneeId: null,
  transitions: [],
  changelogComplete: true,
  sprints: null,
  sprintChanges: null,
  storyPoints: null,
  ...overrides,
});

const run = (issues: NormalizedIssue[], sourceComplete = true) =>
  calculateIncidentMetrics({
    issues,
    window,
    doneStatusNames: doneNames,
    activeStatusNames: activeNames,
    sourceComplete,
  });

const value = (metric: { status: string; value?: unknown }) => {
  expect(metric.status).toBe('available');
  return metric.value;
};

describe('incident counts: spec worked example', () => {
  // SYN-I-01 created Monday, first leaves To Do Tuesday, resolves Wednesday, reopens Thursday.
  // SYN-I-02 created Thursday and stays open. Expected per the spec: reported 2, addressed 1,
  // fixed 1, reopened 1, MTTA 25h, MTTR 51h, backlog 0 at start and 2 at end.
  const issues = [
    incident({
      key: 'SYN-I-01',
      createdAt: '2026-11-23T09:00:00+05:30',
      resolvedAt: '2026-11-25T12:00:00+05:30',
      statusName: 'In Progress',
      statusGroup: 'inProgress',
      transitions: [
        { at: '2026-11-24T10:00:00+05:30', from: 'To Do', to: 'In Progress' },
        { at: '2026-11-25T12:00:00+05:30', from: 'In Progress', to: 'Done' },
        { at: '2026-11-26T09:00:00+05:30', from: 'Done', to: 'In Progress' },
      ],
    }),
    incident({ key: 'SYN-I-02', createdAt: '2026-11-26T17:00:00+05:30' }),
  ];

  it('reports the spec counts for the worked example', () => {
    const metrics = run(issues);
    expect(value(metrics.reported)).toBe(2);
    expect(value(metrics.addressed)).toBe(1);
    expect(value(metrics.fixed)).toBe(1);
    expect(value(metrics.reopened)).toBe(1);
  });

  it('reports backlog at both boundaries', () => {
    const metrics = run(issues);
    expect(value(metrics.backlogAtStart)).toBe(0);
    expect(value(metrics.backlogAtEnd)).toBe(2);
  });

  it('computes MTTA and MTTR from the spec examples', () => {
    const metrics = run(issues);
    expect(value(metrics.mttaHours)).toBe(25);
    expect(value(metrics.mttrHours)).toBe(51);
  });

  it('keeps reopen transitions as provenance without inflating the count', () => {
    const metrics = run(issues);
    expect(metrics.reopenedProvenance).toEqual([
      { issueKey: 'SYN-I-01', transitionAts: ['2026-11-26T09:00:00+05:30'] },
    ]);
  });
});

describe('incident window boundaries', () => {
  it('includes an incident created exactly at the Monday start boundary', () => {
    const metrics = run([incident({ key: 'SYN-B1', createdAt: '2026-11-23T00:00:00+05:30' })]);
    expect(value(metrics.reported)).toBe(1);
  });

  it('includes an incident created exactly at the Friday 18:00 end boundary', () => {
    const metrics = run([incident({ key: 'SYN-B2', createdAt: '2026-11-27T18:00:00+05:30' })]);
    expect(value(metrics.reported)).toBe(1);
  });

  it('excludes an incident one instant after the end boundary', () => {
    const metrics = run([incident({ key: 'SYN-B3', createdAt: '2026-11-27T18:00:00.001+05:30' })]);
    expect(value(metrics.reported)).toBe(0);
  });

  it('does not count an incident created exactly at the start as open before start', () => {
    const metrics = run([incident({ key: 'SYN-B4', createdAt: '2026-11-23T00:00:00+05:30' })]);
    expect(value(metrics.backlogAtStart)).toBe(0);
    expect(value(metrics.backlogAtEnd)).toBe(1);
  });
});

describe('incident once-per-window counting', () => {
  it('counts an issue once as addressed even with a transition and a resolution in the window', () => {
    const metrics = run([
      incident({
        key: 'SYN-C1',
        resolvedAt: '2026-11-24T15:00:00+05:30',
        transitions: [{ at: '2026-11-24T10:00:00+05:30', from: 'To Do', to: 'In Progress' }],
      }),
    ]);
    expect(value(metrics.addressed)).toBe(1);
  });

  it('counts a reopened issue once even with two reopen transitions in one window', () => {
    const metrics = run([
      incident({
        key: 'SYN-C2',
        transitions: [
          { at: '2026-11-24T10:00:00+05:30', from: 'Done', to: 'In Progress' },
          { at: '2026-11-25T10:00:00+05:30', from: 'Done', to: 'To Do' },
        ],
      }),
    ]);
    expect(value(metrics.reopened)).toBe(1);
    expect(metrics.reopenedProvenance[0]?.transitionAts).toHaveLength(2);
  });
});

describe('backlog with reopening', () => {
  it('counts a resolved then reopened issue as open at the window end', () => {
    const metrics = run([
      incident({
        key: 'SYN-R1',
        createdAt: '2026-11-23T09:00:00+05:30',
        resolvedAt: '2026-11-24T12:00:00+05:30',
        transitions: [
          { at: '2026-11-24T12:00:00+05:30', from: 'In Progress', to: 'Done' },
          { at: '2026-11-25T09:00:00+05:30', from: 'Done', to: 'In Progress' },
        ],
      }),
    ]);
    expect(value(metrics.backlogAtEnd)).toBe(1);
  });

  it('does not count a resolved issue as open at the window end', () => {
    const metrics = run([
      incident({
        key: 'SYN-R2',
        createdAt: '2026-11-23T09:00:00+05:30',
        resolvedAt: '2026-11-24T12:00:00+05:30',
      }),
    ]);
    expect(value(metrics.backlogAtEnd)).toBe(0);
  });
});

describe('unavailable versus zero', () => {
  it('reports zero incidents as zero, not unavailable, when the source is complete', () => {
    const metrics = run([]);
    expect(value(metrics.reported)).toBe(0);
  });

  it('reports MTTA as unavailable when no incident has a first To Do exit', () => {
    const metrics = run([incident({ key: 'SYN-D1', transitions: [] })]);
    expect(metrics.mttaHours.status).toBe('unavailable');
  });

  it('reports MTTR as unavailable when nothing was resolved in the window', () => {
    const metrics = run([incident({ key: 'SYN-D2' })]);
    expect(metrics.mttrHours.status).toBe('unavailable');
  });

  it('reports every count as unavailable when source collection was incomplete', () => {
    const metrics = run([incident({ key: 'SYN-D3' })], false);
    expect(metrics.reported.status).toBe('unavailable');
    expect(metrics.backlogAtEnd.status).toBe('unavailable');
  });

  it('ignores non-incident issues in incident counts', () => {
    const metrics = run([incident({ key: 'SYN-D4', category: 'problem' })]);
    expect(value(metrics.reported)).toBe(0);
  });
});
