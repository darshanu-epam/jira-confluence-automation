import { describe, expect, it } from 'vitest';
import type {
  NormalizedIssue,
  SprintChange,
  SprintRecord,
} from '../integrations/jira/normalize.js';
import { calculateSprintMetrics, calculateVelocity, type SprintWindow } from './sprint.js';

// Ten equal test days, evaluated at day 5 (spec sprint-scope example).
const DAY = 86_400_000;
const start = new Date('2026-11-23T00:00:00+05:30');
const sprint: SprintWindow = {
  id: 900,
  name: 'SYN Sprint 1',
  start,
  end: new Date(start.getTime() + 10 * DAY),
};
const evaluationAt = new Date(start.getTime() + 5 * DAY);
const doneStatusNames = new Set(['Done']);
const inSprint: SprintRecord[] = [{ id: 900, name: 'SYN Sprint 1', state: 'active' }];

const issue = (
  overrides: Partial<NormalizedIssue> & { key: string; storyPoints: number | null },
): NormalizedIssue => ({
  category: 'plannedWork',
  priority: 'P3',
  statusGroup: 'inProgress',
  statusName: 'In Progress',
  createdAt: '2026-11-20T09:00:00+05:30',
  resolvedAt: null,
  assigneeId: null,
  transitions: [],
  changelogComplete: true,
  sprints: inSprint,
  sprintChanges: [],
  ...overrides,
});

const add = (at: string): SprintChange => ({ at, addedSprintIds: [900], removedSprintIds: [] });

// Spec example: start members SYN-S-01 (8) and SYN-S-02 (5); SYN-S-03 (3) and SYN-S-04 (2) added
// after start; SYN-S-03 is removed and re-added; SYN-S-04 is removed; SYN-S-01 is Done; SYN-S-05
// is created after start but never added.
const specIssues = (): NormalizedIssue[] => [
  issue({
    key: 'SYN-S-01',
    storyPoints: 8,
    statusName: 'Done',
    statusGroup: 'done',
    sprints: inSprint,
    sprintChanges: [],
  }),
  issue({ key: 'SYN-S-02', storyPoints: 5, sprints: inSprint, sprintChanges: [] }),
  issue({
    key: 'SYN-S-03',
    storyPoints: 3,
    sprints: inSprint,
    sprintChanges: [
      add('2026-11-25T10:00:00+05:30'),
      { at: '2026-11-25T12:00:00+05:30', addedSprintIds: [], removedSprintIds: [900] },
      add('2026-11-26T10:00:00+05:30'),
    ],
  }),
  issue({
    key: 'SYN-S-04',
    storyPoints: 2,
    sprints: [],
    sprintChanges: [
      add('2026-11-25T11:00:00+05:30'),
      { at: '2026-11-26T11:00:00+05:30', addedSprintIds: [], removedSprintIds: [900] },
    ],
  }),
  issue({ key: 'SYN-S-05', storyPoints: 4, sprints: [], sprintChanges: [] }),
];

describe('sprint scope and progress: spec example', () => {
  const metrics = calculateSprintMetrics({
    sprint,
    issues: specIssues(),
    evaluationAt,
    doneStatusNames,
  });

  it('reports planned points from members at start only', () => {
    // SYN-S-01 (8) and SYN-S-02 (5). SYN-S-03 and SYN-S-04 were added after start.
    expect(metrics.plannedPoints).toEqual({ status: 'available', value: 13 });
  });

  it('counts gross added scope once per distinct issue', () => {
    // SYN-S-03 (3) and SYN-S-04 (2); SYN-S-03 is re-added but counted once.
    expect(metrics.addedPoints).toEqual({ status: 'available', value: 5 });
  });

  it('reports current committed and completed points', () => {
    // Current members: SYN-S-01 (8), SYN-S-02 (5), SYN-S-03 (3). SYN-S-04 was removed.
    expect(metrics.currentCommittedPoints).toEqual({ status: 'available', value: 16 });
    expect(metrics.completedPoints).toEqual({ status: 'available', value: 8 });
    expect(metrics.remainingPoints).toEqual({ status: 'available', value: 8 });
  });

  it('reports 50% expected progress and 50% completion, so pace is zero', () => {
    expect(metrics.expectedProgressPercent).toEqual({ status: 'available', value: 50 });
    expect(metrics.completionPercent).toEqual({ status: 'available', value: 50 });
    expect(metrics.pacePercentagePoints).toEqual({ status: 'available', value: 0 });
  });
});

describe('sprint scope rules', () => {
  it('does not count an issue created after start that was never added', () => {
    const metrics = calculateSprintMetrics({
      sprint,
      issues: [issue({ key: 'SYN-X', storyPoints: 4, sprints: [], sprintChanges: [] })],
      evaluationAt,
      doneStatusNames,
    });
    expect(metrics.addedPoints).toEqual({ status: 'available', value: 0 });
  });

  it('counts an issue created before start but added after start as added scope', () => {
    const metrics = calculateSprintMetrics({
      sprint,
      issues: [
        issue({
          key: 'SYN-Y',
          storyPoints: 6,
          createdAt: '2026-11-01T09:00:00+05:30',
          sprints: inSprint,
          sprintChanges: [add('2026-11-24T09:00:00+05:30')],
        }),
      ],
      evaluationAt,
      doneStatusNames,
    });
    expect(metrics.addedPoints).toEqual({ status: 'available', value: 6 });
  });
});

describe('unavailable versus zero', () => {
  it('reports completed points unavailable, not zero, when a member has no points', () => {
    const metrics = calculateSprintMetrics({
      sprint,
      issues: [issue({ key: 'SYN-Z', storyPoints: null, statusName: 'Done', statusGroup: 'done' })],
      evaluationAt,
      doneStatusNames,
    });
    expect(metrics.completedPoints.status).toBe('unavailable');
    expect(metrics.completionPercent.status).toBe('unavailable');
  });

  it('reports added scope unavailable when membership history is incomplete', () => {
    const metrics = calculateSprintMetrics({
      sprint,
      issues: [issue({ key: 'SYN-H', storyPoints: 3, sprintChanges: null })],
      evaluationAt,
      doneStatusNames,
    });
    expect(metrics.addedPoints.status).toBe('unavailable');
  });

  it('reports expected progress unavailable for a zero-length or missing-date sprint', () => {
    const zero = calculateSprintMetrics({
      sprint: { ...sprint, end: start },
      issues: [],
      evaluationAt,
      doneStatusNames,
    });
    expect(zero.expectedProgressPercent.status).toBe('unavailable');

    const noDates = calculateSprintMetrics({
      sprint: { ...sprint, start: null },
      issues: [],
      evaluationAt,
      doneStatusNames,
    });
    expect(noDates.expectedProgressPercent.status).toBe('unavailable');
  });

  it('clamps expected progress to 0-100 percent', () => {
    const before = calculateSprintMetrics({
      sprint,
      issues: [],
      evaluationAt: new Date(start.getTime() - DAY),
      doneStatusNames,
    });
    expect(before.expectedProgressPercent).toEqual({ status: 'available', value: 0 });
    const after = calculateSprintMetrics({
      sprint,
      issues: [],
      evaluationAt: new Date(start.getTime() + 20 * DAY),
      doneStatusNames,
    });
    expect(after.expectedProgressPercent).toEqual({ status: 'available', value: 100 });
  });

  it('reports zero committed points as unavailable completion, not zero percent', () => {
    const metrics = calculateSprintMetrics({ sprint, issues: [], evaluationAt, doneStatusNames });
    expect(metrics.completionPercent.status).toBe('unavailable');
  });

  it('counts blocked members', () => {
    const metrics = calculateSprintMetrics({
      sprint,
      issues: [
        issue({ key: 'SYN-B', storyPoints: 2, statusGroup: 'blocked', statusName: 'Blocked' }),
      ],
      evaluationAt,
      doneStatusNames,
    });
    expect(metrics.blockedItemCount).toEqual({ status: 'available', value: 1 });
  });
});

describe('velocity', () => {
  const closed = (id: number, day: number, points: number | null, complete = true) => ({
    sprintId: id,
    closedAt: new Date(Date.UTC(2026, 10, day)),
    completedPoints: points,
    membershipComplete: complete,
  });

  it('averages the three most recent usable closed sprints (20, 25, 30 gives 25)', () => {
    const velocity = calculateVelocity([closed(1, 1, 20), closed(2, 8, 25), closed(3, 15, 30)]);
    expect(velocity).toEqual({ status: 'available', value: 25 });
  });

  it('is unavailable with only two usable closed sprints', () => {
    expect(calculateVelocity([closed(1, 1, 20), closed(2, 8, 25)]).status).toBe('unavailable');
  });

  it('excludes a closed sprint with incomplete membership or missing points', () => {
    const velocity = calculateVelocity([
      closed(1, 1, 20),
      closed(2, 8, 25),
      closed(3, 15, 30, false),
      closed(4, 22, null),
    ]);
    expect(velocity.status).toBe('unavailable');
  });
});
