import type { NormalizedIssue } from '../integrations/jira/normalize.js';
import type { Availability } from './incidents.js';

// Sprint calculations, following the specification's sprint rules. Pure functions: inputs are
// normalized issues and sprint boundaries, outputs carry explicit availability. Points, membership,
// and history that are missing make the affected value unavailable, never zero.

export interface SprintWindow {
  id: number;
  name: string;
  start: Date | null;
  end: Date | null;
}

const available = <T>(value: T): Availability<T> => ({ status: 'available', value });
const unavailable = <T>(reason: string): Availability<T> => ({ status: 'unavailable', reason });

const ms = (value: string | Date): number => new Date(value).getTime();

// Issues that belong to the sprint at the evaluation time. Null membership means unknown, so the
// caller must treat the whole calculation as unavailable.
const hasMembership = (issue: NormalizedIssue, sprintId: number): boolean =>
  (issue.sprints ?? []).some((sprint) => sprint.id === sprintId);

// Gross added scope: each distinct issue counts once, at its first addition after sprint start.
// The estimate used is the issue's points at that addition; a later re-estimate does not add scope.
const firstAdditionAfterStart = (
  issue: NormalizedIssue,
  sprintId: number,
  startMs: number,
): number | null => {
  const additions = (issue.sprintChanges ?? [])
    .filter((change) => change.addedSprintIds.includes(sprintId) && ms(change.at) > startMs)
    .sort((a, b) => ms(a.at) - ms(b.at));
  return additions.length > 0 ? ms(additions[0]?.at ?? '') : null;
};

export interface SprintMetricsInput {
  sprint: SprintWindow;
  issues: readonly NormalizedIssue[];
  evaluationAt: Date;
  // Groups of statuses from configuration; only issues in the done group are completed.
  doneStatusNames: ReadonlySet<string>;
}

export interface SprintMetrics {
  plannedPoints: Availability<number>;
  addedPoints: Availability<number>;
  currentCommittedPoints: Availability<number>;
  completedPoints: Availability<number>;
  remainingPoints: Availability<number>;
  expectedProgressPercent: Availability<number>;
  completionPercent: Availability<number>;
  pacePercentagePoints: Availability<number>;
  blockedItemCount: Availability<number>;
}

const pointsOf = (issue: NormalizedIssue): number | null => issue.storyPoints;

export const calculateSprintMetrics = (input: SprintMetricsInput): SprintMetrics => {
  const { sprint, issues, evaluationAt, doneStatusNames } = input;
  const members = issues.filter((issue) => hasMembership(issue, sprint.id));
  const startMs = sprint.start?.getTime() ?? null;

  // Planned: estimate of issues in the sprint at start. A member added after start is not planned.
  const plannedKnown = startMs !== null && issues.every((issue) => issue.sprints !== null);
  const planned: Availability<number> = !plannedKnown
    ? unavailable('sprint start or membership is missing')
    : (() => {
        const atStart = issues.filter((issue) => {
          const sprintsAtStart = issue.sprints ?? [];
          const inSprintAtStart = sprintsAtStart.some((s) => s.id === sprint.id);
          const addedLater = (issue.sprintChanges ?? []).some(
            (change) =>
              change.addedSprintIds.includes(sprint.id) &&
              startMs !== null &&
              ms(change.at) > startMs,
          );
          return inSprintAtStart && !addedLater;
        });
        const points = atStart.map(pointsOf);
        return points.some((value) => value === null)
          ? unavailable('a planned issue is missing story points')
          : available(points.reduce<number>((sum, value) => sum + (value ?? 0), 0));
      })();

  // Added: each distinct issue counted once, at its estimate at the first addition after start.
  const addedPoints: Availability<number> =
    startMs === null || issues.some((issue) => issue.sprintChanges === null)
      ? unavailable('sprint membership history is incomplete')
      : (() => {
          const added = issues.filter(
            (issue) => firstAdditionAfterStart(issue, sprint.id, startMs) !== null,
          );
          const points = added.map(pointsOf);
          return points.some((value) => value === null)
            ? unavailable('an added issue is missing story points')
            : available(points.reduce<number>((sum, value) => sum + (value ?? 0), 0));
        })();

  // Current committed: points of issues that are members of the sprint at evaluation time.
  const committed: Availability<number> = (() => {
    if (members.some((issue) => pointsOf(issue) === null)) {
      return unavailable('a committed issue is missing story points');
    }
    return available(members.reduce<number>((sum, issue) => sum + (pointsOf(issue) ?? 0), 0));
  })();

  // Completed: current members whose status is in the configured done group at evaluation time.
  const completedMembers = members.filter((issue) => doneStatusNames.has(issue.statusName));
  const completed: Availability<number> = (() => {
    if (completedMembers.some((issue) => pointsOf(issue) === null)) {
      return unavailable('a completed issue is missing story points');
    }
    return available(
      completedMembers.reduce<number>((sum, issue) => sum + (pointsOf(issue) ?? 0), 0),
    );
  })();

  const remaining: Availability<number> =
    committed.status === 'available' && completed.status === 'available'
      ? available(committed.value - completed.value)
      : unavailable('committed or completed points are unavailable');

  // Expected progress: elapsed duration over total, clamped to 0-100. Invalid dates make it unavailable.
  const expected: Availability<number> = (() => {
    if (sprint.start === null || sprint.end === null)
      return unavailable('sprint dates are missing');
    const total = sprint.end.getTime() - sprint.start.getTime();
    if (total <= 0) return unavailable('sprint has zero or negative length');
    const elapsed = evaluationAt.getTime() - sprint.start.getTime();
    return available(Math.min(100, Math.max(0, (elapsed / total) * 100)));
  })();

  // Completion percent: completed over committed. Zero committed points makes it unavailable.
  const completion: Availability<number> =
    committed.status === 'available' && completed.status === 'available'
      ? committed.value === 0
        ? unavailable('no committed points')
        : available((completed.value / committed.value) * 100)
      : unavailable('committed or completed points are unavailable');

  // Pace: completion minus expected, in percentage points. Calculated from unrounded values.
  const pace: Availability<number> =
    completion.status === 'available' && expected.status === 'available'
      ? available(completion.value - expected.value)
      : unavailable('completion or expected progress is unavailable');

  // Blocked items: current members whose status is in the blocked/waiting group. Count only.
  const blocked = members.filter((issue) => issue.statusGroup === 'blocked');
  return {
    plannedPoints: planned,
    addedPoints: addedPoints,
    currentCommittedPoints: committed,
    completedPoints: completed,
    remainingPoints: remaining,
    expectedProgressPercent: expected,
    completionPercent: completion,
    pacePercentagePoints: pace,
    blockedItemCount: available(blocked.length),
  };
};

// Velocity: the mean completed points of the three most recent usable closed sprints. A closed
// sprint is usable only when its membership, completion, and point data are complete at close.
export interface ClosedSprintSummary {
  sprintId: number;
  closedAt: Date;
  completedPoints: number | null;
  membershipComplete: boolean;
}

export const calculateVelocity = (closed: readonly ClosedSprintSummary[]): Availability<number> => {
  const usable = closed
    .filter((sprint) => sprint.membershipComplete && sprint.completedPoints !== null)
    .sort((a, b) => b.closedAt.getTime() - a.closedAt.getTime());
  if (usable.length < 3) {
    return unavailable(`fewer than three usable closed sprints (found ${String(usable.length)})`);
  }
  const latest = usable.slice(0, 3);
  return available(latest.reduce((sum, sprint) => sum + (sprint.completedPoints ?? 0), 0) / 3);
};
