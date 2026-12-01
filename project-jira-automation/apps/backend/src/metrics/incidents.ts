import type { NormalizedIssue, StatusTransition } from '../integrations/jira/normalize.js';

// Pure incident calculations. Inputs are already normalized; outputs carry explicit availability
// so unavailable values are never reported as zero.

export interface Window {
  start: Date;
  end: Date;
}

export type Availability<T> =
  | { status: 'available'; value: T }
  | { status: 'unavailable'; reason: string };

const available = <T>(value: T): Availability<T> => ({ status: 'available', value });
const unavailable = <T>(reason: string): Availability<T> => ({ status: 'unavailable', reason });

const inWindow = (at: Date, window: Window): boolean =>
  at.getTime() >= window.start.getTime() && at.getTime() <= window.end.getTime();

const ms = (value: string | Date): number => new Date(value).getTime();

const isIncident = (issue: NormalizedIssue): boolean => issue.category === 'incident';

// The response proxy is the first configured transition out of To Do.
export const firstTransitionOutOfTodo = (
  transitions: readonly StatusTransition[],
): StatusTransition | null => {
  const sorted = [...transitions].sort((a, b) => ms(a.at) - ms(b.at));
  return sorted.find((transition) => transition.from === 'To Do') ?? null;
};

// Reopened: a transition from a Done-group status back to an active status, inside the window.
const reopenTransitions = (
  issue: NormalizedIssue,
  window: Window,
  doneStatusNames: ReadonlySet<string>,
  activeStatusNames: ReadonlySet<string>,
): StatusTransition[] =>
  issue.transitions.filter(
    (transition) =>
      inWindow(new Date(transition.at), window) &&
      transition.from !== null &&
      transition.to !== null &&
      doneStatusNames.has(transition.from) &&
      activeStatusNames.has(transition.to),
  );

export interface IncidentMetricsInput {
  issues: readonly NormalizedIssue[];
  window: Window;
  // Status names by group, from configuration.
  doneStatusNames: ReadonlySet<string>;
  activeStatusNames: ReadonlySet<string>;
  // Whether the Jira source returned a complete set of issues for this window.
  sourceComplete: boolean;
}

export interface IncidentMetrics {
  reported: Availability<number>;
  addressed: Availability<number>;
  fixed: Availability<number>;
  reopened: Availability<number>;
  backlogAtStart: Availability<number>;
  backlogAtEnd: Availability<number>;
  mttaHours: Availability<number>;
  mttrHours: Availability<number>;
  // Provenance: which issues and transitions produced each reopened count.
  reopenedProvenance: { issueKey: string; transitionAts: string[] }[];
}

// Open state of an issue at an instant, derived from its creation, its resolution, and any
// later reopen transitions. A reopen (a Done-group status back to an active one) makes the issue
// open again, so resolution alone is not enough.
//
// `inclusive` decides whether an event exactly at the instant has already happened:
//   start boundary (inclusive=false): backlog is the state immediately before the instant.
//   end boundary   (inclusive=true):  backlog is the state after transitions through the instant.
const openAt = (
  issue: NormalizedIssue,
  instant: Date,
  inclusive: boolean,
  doneStatusNames: ReadonlySet<string>,
): boolean => {
  const at = instant.getTime();
  const happened = (time: number): boolean => (inclusive ? time <= at : time < at);

  if (!happened(ms(issue.createdAt))) return false;

  // Events are applied in time order: each resolution or reopen flips the state.
  const events: { time: number; open: boolean }[] = [];
  if (issue.resolvedAt !== null) {
    events.push({ time: ms(issue.resolvedAt), open: false });
  }
  for (const transition of issue.transitions) {
    if (transition.from !== null && transition.to !== null) {
      if (doneStatusNames.has(transition.from) && !doneStatusNames.has(transition.to)) {
        events.push({ time: ms(transition.at), open: true });
      } else if (!doneStatusNames.has(transition.from) && doneStatusNames.has(transition.to)) {
        events.push({ time: ms(transition.at), open: false });
      }
    }
  }
  events.sort((a, b) => a.time - b.time);

  let open = true;
  for (const event of events) {
    if (!happened(event.time)) break;
    open = event.open;
  }
  return open;
};

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

export const calculateIncidentMetrics = (input: IncidentMetricsInput): IncidentMetrics => {
  const { window, issues } = input;
  const incidents = issues.filter(isIncident);
  const unavailableReason = input.sourceComplete ? null : 'source collection was incomplete';

  const withUnavailable = <T>(fn: () => Availability<T>): Availability<T> =>
    unavailableReason ? unavailable<T>(unavailableReason) : fn();

  const createdInWindow = incidents.filter((issue) => inWindow(new Date(issue.createdAt), window));
  const resolvedInWindow = incidents.filter(
    (issue) => issue.resolvedAt !== null && inWindow(new Date(issue.resolvedAt), window),
  );

  // Addressed: first To Do exit in the window, or resolved in the window; counted once per issue.
  const addressedKeys = new Set<string>();
  for (const issue of incidents) {
    const firstExit = firstTransitionOutOfTodo(issue.transitions);
    if (firstExit && inWindow(new Date(firstExit.at), window)) addressedKeys.add(issue.key);
    if (issue.resolvedAt !== null && inWindow(new Date(issue.resolvedAt), window))
      addressedKeys.add(issue.key);
  }

  const reopenedProvenance = incidents
    .map((issue) => ({
      issueKey: issue.key,
      transitionAts: reopenTransitions(
        issue,
        window,
        input.doneStatusNames,
        input.activeStatusNames,
      ).map((transition) => transition.at),
    }))
    .filter((entry) => entry.transitionAts.length > 0);

  // MTTA: only incidents created in the window that have a first To Do exit. No fabricated values.
  const responseHours = createdInWindow
    .map((issue) => {
      const exit = firstTransitionOutOfTodo(issue.transitions);
      return exit ? (ms(exit.at) - ms(issue.createdAt)) / 3_600_000 : null;
    })
    .filter((value): value is number => value !== null);

  const resolutionHours = resolvedInWindow.map(
    (issue) => (ms(issue.resolvedAt ?? issue.createdAt) - ms(issue.createdAt)) / 3_600_000,
  );

  return {
    reported: withUnavailable(() => available(createdInWindow.length)),
    addressed: withUnavailable(() => available(addressedKeys.size)),
    fixed: withUnavailable(() => available(resolvedInWindow.length)),
    reopened: withUnavailable(() => available(reopenedProvenance.length)),
    backlogAtStart: withUnavailable(() =>
      available(
        incidents.filter((issue) => openAt(issue, window.start, false, input.doneStatusNames))
          .length,
      ),
    ),
    backlogAtEnd: withUnavailable(() =>
      available(
        incidents.filter((issue) => openAt(issue, window.end, true, input.doneStatusNames)).length,
      ),
    ),
    mttaHours: withUnavailable(() =>
      responseHours.length === 0
        ? unavailable('no incident in the window has a first To Do exit')
        : available(mean(responseHours)),
    ),
    mttrHours: withUnavailable(() =>
      resolutionHours.length === 0
        ? unavailable('no incident was resolved in the window')
        : available(mean(resolutionHours)),
    ),
    reopenedProvenance,
  };
};
