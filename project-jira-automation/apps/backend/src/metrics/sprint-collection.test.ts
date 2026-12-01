import { describe, expect, it } from 'vitest';
import { createJiraClient } from '../integrations/jira/client.js';
import { mappings, syntheticIssue } from '../integrations/jira/fixtures.js';
import { collectSprintMetrics, VELOCITY_SPRINT_COUNT } from './sprint-collection.js';

const fieldIds = { sprint: 'customfield_2', storyPoints: 'customfield_1' };
const json = (body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });

const pointed = (key: string, points: number, status: string) => {
  const issue = syntheticIssue(key, { status, issuetype: 'Story' });
  (issue.fields as Record<string, unknown>)[fieldIds.storyPoints] = points;
  (issue.fields as Record<string, unknown>)[fieldIds.sprint] = [
    { id: 7, name: 'Sprint 7', state: 'active' },
  ];
  return issue;
};

// Routes Agile calls by path so each test can describe the board it simulates.
const boardFetch = (routes: Record<string, unknown>) =>
  (async (input: string | URL | Request) => {
    const url = new URL(String(input));
    const key = `${url.pathname}${url.searchParams.get('state') ? `?state=${url.searchParams.get('state')}` : ''}`;
    const body = routes[key] ?? routes[url.pathname];
    if (body === undefined) return json({ startAt: 0, maxResults: 50, isLast: true, values: [] });
    return json(body);
  }) as typeof fetch;

const clientFor = (fetchImpl: typeof fetch) =>
  createJiraClient({
    siteUrl: 'https://example.atlassian.net',
    email: 'svc@example.test',
    apiToken: 'TOKEN-NOT-REAL',
    fetchImpl,
    sleep: async () => {},
    random: () => 0,
  });

const input = {
  boardId: 101,
  mappings,
  fieldIds,
  doneStatusNames: new Set(['Done']),
  evaluationAt: new Date('2026-11-27T12:00:00+05:30'),
};

describe('sprint collection', () => {
  it('reports the active sprint as unavailable when the board has none, never as zero', async () => {
    const client = clientFor(boardFetch({}));
    const result = await collectSprintMetrics(client, input);

    expect(result.activeSprint).toBeNull();
    expect(result.metrics).toBeNull();
    expect(result.velocity.status).toBe('unavailable');
    expect(result.unavailableReason).toContain('No active sprint');
  });

  it('calculates sprint metrics from the active sprint issues', async () => {
    const client = clientFor(
      boardFetch({
        '/rest/agile/1.0/board/101/sprint?state=active': {
          startAt: 0,
          maxResults: 1,
          isLast: true,
          values: [
            {
              id: 7,
              name: 'Sprint 7',
              state: 'active',
              startDate: '2026-11-23T09:00:00+05:30',
              endDate: '2026-11-30T18:00:00+05:30',
            },
          ],
        },
        '/rest/agile/1.0/board/101/sprint/7/issue': {
          startAt: 0,
          maxResults: 50,
          total: 2,
          issues: [pointed('SYN-1', 5, 'Done'), pointed('SYN-2', 3, 'In Progress')],
        },
      }),
    );
    const result = await collectSprintMetrics(client, input);

    expect(result.activeSprint).toEqual({ id: 7, name: 'Sprint 7' });
    expect(result.metrics?.completedPoints).toEqual({ status: 'available', value: 5 });
  });

  it('excludes a closed sprint with no completed points from velocity instead of counting it as zero', async () => {
    const closedSprint = (id: number, end: string) => ({
      id,
      name: `Sprint ${String(id)}`,
      state: 'closed',
      startDate: '2026-11-01T09:00:00+05:30',
      endDate: end,
    });
    // Four closed sprints, newest first. Sprint 4 has no points, so it is unusable. The three most
    // recent usable sprints are 3, 2 and 1 with points 6, 9 and 12, so velocity is their mean, 9.
    const client = clientFor(
      boardFetch({
        '/rest/agile/1.0/board/101/sprint?state=active': {
          startAt: 0,
          maxResults: 1,
          isLast: true,
          values: [{ id: 9, name: 'Sprint 9', state: 'active' }],
        },
        '/rest/agile/1.0/board/101/sprint?state=closed': {
          startAt: 0,
          maxResults: VELOCITY_SPRINT_COUNT,
          isLast: true,
          values: [
            closedSprint(4, '2026-11-27T18:00:00+05:30'),
            closedSprint(3, '2026-11-20T18:00:00+05:30'),
            closedSprint(2, '2026-11-13T18:00:00+05:30'),
            closedSprint(1, '2026-11-06T18:00:00+05:30'),
          ],
        },
        '/rest/agile/1.0/board/101/sprint/9/issue': {
          startAt: 0,
          maxResults: 50,
          total: 0,
          issues: [],
        },
        '/rest/agile/1.0/board/101/sprint/4/issue': {
          startAt: 0,
          maxResults: 50,
          total: 1,
          issues: [syntheticIssue('SYN-6', { status: 'Done', issuetype: 'Story' })],
        },
        '/rest/agile/1.0/board/101/sprint/3/issue': {
          startAt: 0,
          maxResults: 50,
          total: 1,
          issues: [pointed('SYN-3', 6, 'Done')],
        },
        '/rest/agile/1.0/board/101/sprint/2/issue': {
          startAt: 0,
          maxResults: 50,
          total: 1,
          issues: [pointed('SYN-2', 9, 'Done')],
        },
        '/rest/agile/1.0/board/101/sprint/1/issue': {
          startAt: 0,
          maxResults: 50,
          total: 1,
          issues: [pointed('SYN-1', 12, 'Done')],
        },
      }),
    );
    const result = await collectSprintMetrics(client, { ...input, boardId: 101 });

    expect(result.velocity).toEqual({ status: 'available', value: 9 });
  });
});
