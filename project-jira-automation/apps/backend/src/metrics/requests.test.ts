import { describe, expect, it } from 'vitest';
import type { NormalizedIssue } from '../integrations/jira/normalize.js';
import { calculateRequestCounts } from './requests.js';

const window = { start: new Date('2026-11-22T18:30:00Z'), end: new Date('2026-11-27T12:30:00Z') };
const done = new Set(['Done']);

const item = (
  overrides: Partial<NormalizedIssue> & { key: string; category: NormalizedIssue['category'] },
): NormalizedIssue => ({
  priority: 'P3',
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

const count = (result: { status: string; value?: unknown }) => {
  expect(result.status).toBe('available');
  return result.value;
};

describe('Problem and Service Request counts', () => {
  // Spec example, current window (SYN-P-* and SYN-R-* as in the specification).
  // Problems: P-01 created and Done, P-02 created and open, P-03 created and Done.
  // Service Requests: R-02 created and Done, R-03 created and open, and R-01 created in the
  // previous window that moves to Done in this window (closed here, not reported here).
  const issues = [
    item({ key: 'P-01', category: 'problem', resolvedAt: '2026-11-24T10:00:00+05:30' }),
    item({ key: 'P-02', category: 'problem' }),
    item({ key: 'P-03', category: 'problem', resolvedAt: '2026-11-25T10:00:00+05:30' }),
    item({
      key: 'R-01',
      category: 'serviceRequest',
      createdAt: '2026-11-18T09:00:00+05:30',
      transitions: [{ at: '2026-11-24T12:00:00+05:30', from: 'In Progress', to: 'Done' }],
    }),
    item({ key: 'R-02', category: 'serviceRequest', resolvedAt: '2026-11-24T11:00:00+05:30' }),
    item({ key: 'R-03', category: 'serviceRequest' }),
  ];

  it('reports the spec counts for Problems in the current window', () => {
    const counts = calculateRequestCounts(issues, 'problem', window, done, true);
    expect(count(counts.reported)).toBe(3);
    expect(count(counts.closed)).toBe(2);
    expect(count(counts.openAtEnd)).toBe(1);
  });

  it('reports the spec counts for Service Requests in the current window', () => {
    const counts = calculateRequestCounts(issues, 'serviceRequest', window, done, true);
    // Reported counts only requests created in the window; R-01 is closed here but was not reported here.
    expect(count(counts.reported)).toBe(2);
    expect(count(counts.closed)).toBe(2);
    expect(count(counts.openAtEnd)).toBe(1);
  });

  it('never counts incidents in Problem or Service Request totals', () => {
    const mixed = [...issues, item({ key: 'I-01', category: 'incident' })];
    const counts = calculateRequestCounts(mixed, 'problem', window, done, true);
    expect(count(counts.reported)).toBe(3);
  });

  it('counts a request once as closed even with several Done transitions', () => {
    const repeated = [
      item({
        key: 'P-09',
        category: 'problem',
        transitions: [
          { at: '2026-11-24T10:00:00+05:30', from: 'In Progress', to: 'Done' },
          { at: '2026-11-25T10:00:00+05:30', from: 'Done', to: 'Done' },
        ],
      }),
    ];
    expect(count(calculateRequestCounts(repeated, 'problem', window, done, true).closed)).toBe(1);
  });

  it('reports unavailable, not zero, when source collection was incomplete', () => {
    const counts = calculateRequestCounts(issues, 'problem', window, done, false);
    expect(counts.reported.status).toBe('unavailable');
    expect(counts.closed.status).toBe('unavailable');
  });
});
