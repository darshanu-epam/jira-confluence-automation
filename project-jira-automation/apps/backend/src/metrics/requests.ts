import type { NormalizedIssue } from '../integrations/jira/normalize.js';
import type { Availability, Window } from './incidents.js';

// Problem and Service Request counts. These are reported separately from incidents and never
// receive an SLA result (spec: Problem and Service Request counts are not incident SLA data).

export interface RequestCounts {
  reported: Availability<number>;
  closed: Availability<number>;
  openAtEnd: Availability<number>;
}

const ms = (value: string): number => new Date(value).getTime();

const inWindow = (value: string, window: Window): boolean => {
  const time = ms(value);
  return time >= window.start.getTime() && time <= window.end.getTime();
};

const unavailable = <T>(reason: string): Availability<T> => ({ status: 'unavailable', reason });
const available = <T>(value: T): Availability<T> => ({ status: 'available', value });

// Closed in the window: a transition into a Done-group status (or the resolution timestamp)
// happens inside the window. Each issue counts once.
const closedInWindow = (
  issue: NormalizedIssue,
  window: Window,
  doneStatusNames: ReadonlySet<string>,
): boolean => {
  if (issue.resolvedAt !== null && inWindow(issue.resolvedAt, window)) return true;
  return issue.transitions.some(
    (transition) =>
      transition.to !== null &&
      doneStatusNames.has(transition.to) &&
      inWindow(transition.at, window),
  );
};

export const calculateRequestCounts = (
  issues: readonly NormalizedIssue[],
  category: 'problem' | 'serviceRequest',
  window: Window,
  doneStatusNames: ReadonlySet<string>,
  sourceComplete: boolean,
): RequestCounts => {
  if (!sourceComplete) {
    const reason = 'source collection was incomplete';
    return {
      reported: unavailable(reason),
      closed: unavailable(reason),
      openAtEnd: unavailable(reason),
    };
  }

  const items = issues.filter((issue) => issue.category === category);
  const reported = items.filter((issue) => inWindow(issue.createdAt, window));
  const closed = items.filter((issue) => closedInWindow(issue, window, doneStatusNames));
  // Open at the end: created by the window end and not closed by it, where closure means a
  // resolution or a Done transition at or before the end boundary.
  const openAtEnd = items.filter((issue) => {
    if (ms(issue.createdAt) > window.end.getTime()) return false;
    const closedByEnd =
      (issue.resolvedAt !== null && ms(issue.resolvedAt) <= window.end.getTime()) ||
      issue.transitions.some(
        (transition) =>
          transition.to !== null &&
          doneStatusNames.has(transition.to) &&
          ms(transition.at) <= window.end.getTime(),
      );
    return !closedByEnd;
  });

  return {
    reported: available(reported.length),
    closed: available(closed.length),
    openAtEnd: available(openAtEnd.length),
  };
};
