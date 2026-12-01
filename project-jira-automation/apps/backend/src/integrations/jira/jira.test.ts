import { describe, expect, it, vi } from 'vitest';
import { JiraError, MAX_ATTEMPTS, createJiraClient } from './client.js';
import { jsonPage, completeChangelog, mappings, syntheticIssue } from './fixtures.js';
import { normalizeIssues } from './normalize.js';
import { JiraCredentialsError, readJiraCredentials } from './credentials.js';

const baseOptions = {
  siteUrl: 'https://example.atlassian.net',
  email: 'svc@example.test',
  apiToken: 'TOKEN-NOT-REAL',
};
const noSleep = async () => {};
const search = { jql: 'project = SYN', fields: ['issuetype', 'priority', 'status', 'created'] };

describe('Jira client: pagination and field selection', () => {
  it('collects every page with explicit fields and startAt offsets', async () => {
    const urls: string[] = [];
    const pages = [[syntheticIssue('SYN-1'), syntheticIssue('SYN-2')], [syntheticIssue('SYN-3')]];
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      urls.push(String(input));
      const startAt = Number(new URL(String(input)).searchParams.get('startAt'));
      return startAt === 0 ? jsonPage(pages[0] ?? [], 3, 0) : jsonPage(pages[1] ?? [], 3, 2);
    });
    const client = createJiraClient({ ...baseOptions, fetchImpl, sleep: noSleep, random: () => 0 });

    const issues = await client.searchAll({ ...search, maxResults: 2 });

    expect(issues).toHaveLength(3);
    expect(urls[0]).toContain('fields=issuetype%2Cpriority%2Cstatus%2Ccreated');
    expect(urls[1]).toContain('startAt=2');
  });

  it('stops when a page is empty even if the total says more remain', async () => {
    const fetchImpl = vi.fn(async () => jsonPage([], 10, 0));
    const client = createJiraClient({ ...baseOptions, fetchImpl, sleep: noSleep });
    await expect(client.searchAll(search)).resolves.toEqual([]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('sends credentials only in the Authorization header, never in the URL', async () => {
    const fetchImpl = vi.fn(async () => jsonPage([], 0, 0));
    const client = createJiraClient({ ...baseOptions, fetchImpl, sleep: noSleep });
    await client.searchAll(search);
    const firstCall = fetchImpl.mock.calls[0];
    expect(firstCall).toBeDefined();
    const [url, init] = firstCall as unknown as [string, RequestInit];
    expect(String(url)).not.toContain('TOKEN-NOT-REAL');
    expect(init.headers).toMatchObject({
      Authorization: expect.stringMatching(/^Basic /),
    });
  });
});

describe('Jira client: retries and failures', () => {
  it('retries a rate-limited page, honours Retry-After, and then succeeds', async () => {
    const sleeps: number[] = [];
    let calls = 0;
    const fetchImpl = vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        return new Response('slow down', { status: 429, headers: { 'retry-after': '3' } });
      }
      return jsonPage([syntheticIssue('SYN-1')], 1, 0);
    });
    const client = createJiraClient({
      ...baseOptions,
      fetchImpl,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    const issues = await client.searchAll(search);
    expect(issues).toHaveLength(1);
    expect(sleeps).toEqual([3000]);
  });

  it('caps Retry-After at 30 seconds', async () => {
    const sleeps: number[] = [];
    let calls = 0;
    const fetchImpl = vi.fn(async () => {
      calls += 1;
      return calls === 1
        ? new Response('', { status: 429, headers: { 'retry-after': '600' } })
        : jsonPage([], 0, 0);
    });
    const client = createJiraClient({
      ...baseOptions,
      fetchImpl,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    await client.searchAll(search);
    expect(sleeps).toEqual([30000]);
  });

  it('gives up after the bounded number of attempts on persistent 5xx', async () => {
    const fetchImpl = vi.fn(async () => new Response('', { status: 503 }));
    const client = createJiraClient({ ...baseOptions, fetchImpl, sleep: noSleep, random: () => 0 });
    const error = await client.searchAll(search).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(JiraError);
    expect(error).toMatchObject({ kind: 'upstream', attempts: MAX_ATTEMPTS });
    expect(fetchImpl).toHaveBeenCalledTimes(MAX_ATTEMPTS);
  });

  it('never retries authentication failures', async () => {
    const fetchImpl = vi.fn(async () => new Response('', { status: 401 }));
    const client = createJiraClient({ ...baseOptions, fetchImpl, sleep: noSleep });
    await expect(client.searchAll(search)).rejects.toMatchObject({
      kind: 'authentication',
      attempts: 1,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('never retries permission or malformed-response failures', async () => {
    const forbidden = vi.fn(async () => new Response('', { status: 403 }));
    await expect(
      createJiraClient({ ...baseOptions, fetchImpl: forbidden, sleep: noSleep }).searchAll(search),
    ).rejects.toMatchObject({ kind: 'permission', attempts: 1 });

    const malformed = vi.fn(async () => new Response('{"unexpected":true}', { status: 200 }));
    await expect(
      createJiraClient({ ...baseOptions, fetchImpl: malformed, sleep: noSleep }).searchAll(search),
    ).rejects.toMatchObject({ kind: 'validation', attempts: 1 });
    expect(malformed).toHaveBeenCalledTimes(1);
  });

  it('reports a response timeout as a timeout, not as success', async () => {
    const fetchImpl = vi.fn(
      (_input: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    );
    const client = createJiraClient({
      ...baseOptions,
      fetchImpl,
      sleep: noSleep,
      responseTimeoutMs: 5,
    });
    await expect(client.searchAll(search)).rejects.toMatchObject({ kind: 'timeout' });
  });
});

describe('Jira normalization', () => {
  it('maps priority, status, and issue type through configured mappings', () => {
    const result = normalizeIssues(
      [syntheticIssue('SYN-1', { priority: 'Highest', status: 'Done', issuetype: 'Problem' })],
      mappings,
    );
    expect(result.issues[0]).toMatchObject({
      key: 'SYN-1',
      priority: 'P1',
      statusGroup: 'done',
      category: 'problem',
    });
    // No changelog was requested, so transition data is incomplete. That is reported, not hidden.
    expect(result.warnings).toEqual([
      { issueKey: 'SYN-1', code: 'incomplete_changelog', value: null },
    ]);
  });

  it('marks an unmapped priority as unmapped rather than defaulting to P3', () => {
    const result = normalizeIssues([syntheticIssue('SYN-2', { priority: 'Blocker' })], mappings);
    expect(result.issues[0]?.priority).toBe('unmapped');
    expect(result.warnings).toContainEqual({
      issueKey: 'SYN-2',
      code: 'unmapped_priority',
      value: 'Blocker',
    });
  });

  it('records a missing priority as unmapped with a warning', () => {
    const result = normalizeIssues([syntheticIssue('SYN-3', { priority: null })], mappings);
    expect(result.issues[0]?.priority).toBe('unmapped');
    expect(result.warnings).toContainEqual({
      issueKey: 'SYN-3',
      code: 'unmapped_priority',
      value: null,
    });
  });

  it('flags an unknown status and an unknown issue type', () => {
    const result = normalizeIssues(
      [syntheticIssue('SYN-4', { status: 'Waiting on Vendor', issuetype: 'Epic' })],
      mappings,
    );
    expect(result.issues[0]).toMatchObject({ statusGroup: 'unmapped', category: 'other' });
    expect(result.warnings.map((warning) => warning.code)).toEqual(
      expect.arrayContaining(['unmapped_status', 'unmapped_issue_type']),
    );
  });

  it('marks an incomplete changelog so transition metrics can be unavailable', () => {
    const truncated = { total: 5, histories: completeChangelog.histories };
    const result = normalizeIssues([syntheticIssue('SYN-5', { changelog: truncated })], mappings);
    expect(result.issues[0]?.changelogComplete).toBe(false);
    expect(result.warnings).toContainEqual({
      issueKey: 'SYN-5',
      code: 'incomplete_changelog',
      value: null,
    });
  });

  it('extracts status transitions from a complete changelog', () => {
    const result = normalizeIssues(
      [syntheticIssue('SYN-6', { changelog: completeChangelog })],
      mappings,
    );
    expect(result.issues[0]?.transitions).toEqual([
      { at: '2026-11-23T10:00:00+05:30', from: 'To Do', to: 'In Progress' },
    ]);
    expect(result.issues[0]?.changelogComplete).toBe(true);
  });

  it('rejects a payload with a missing required field and names only the field path', () => {
    const broken = {
      key: 'SYN-7',
      fields: { issuetype: { name: 'Incident' }, status: { name: 'To Do' } },
    };
    const result = normalizeIssues([broken], mappings);
    expect(result.issues).toEqual([]);
    expect(result.rejected).toHaveLength(1);
    expect(result.rejected[0]?.reason).toContain('fields.created');
    expect(JSON.stringify(result.rejected)).not.toContain('SYN-7');
  });
});

describe('Jira credentials from the environment', () => {
  it('names only the missing variables and never echoes a value', () => {
    const error = (() => {
      try {
        readJiraCredentials({
          JIRA_SITE_URL: 'https://example.atlassian.net',
          JIRA_API_TOKEN: 'SECRET-VALUE-XYZ',
        });
        return null;
      } catch (caught) {
        return caught;
      }
    })();
    expect(error).toBeInstanceOf(JiraCredentialsError);
    expect((error as JiraCredentialsError).missing).toEqual(['JIRA_EMAIL']);
    expect(String((error as Error).message)).not.toContain('SECRET-VALUE-XYZ');
  });

  it('returns trimmed credentials when all three are set', () => {
    expect(
      readJiraCredentials({
        JIRA_SITE_URL: ' https://example.atlassian.net ',
        JIRA_EMAIL: 'svc@example.test',
        JIRA_API_TOKEN: 'TOKEN-NOT-REAL',
      }),
    ).toEqual({
      siteUrl: 'https://example.atlassian.net',
      email: 'svc@example.test',
      apiToken: 'TOKEN-NOT-REAL',
    });
  });
});

const agileJson = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('Jira client: Agile sprint collection', () => {
  const boardId = 101;

  it('lists active sprints with the state filter and returns an empty list when none is active', async () => {
    const urls: string[] = [];
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      urls.push(String(input));
      return agileJson({ startAt: 0, maxResults: 50, isLast: true, values: [] });
    });
    const client = createJiraClient({ ...baseOptions, fetchImpl, sleep: noSleep });

    const active = await client.listBoardSprints(boardId, 'active', 3);

    expect(active).toEqual([]);
    expect(urls[0]).toContain(`/rest/agile/1.0/board/${String(boardId)}/sprint`);
    expect(urls[0]).toContain('state=active');
  });

  it('pages sprint lists by isLast when total is absent and respects the closed-sprint limit', async () => {
    const pages = [
      {
        startAt: 0,
        maxResults: 2,
        isLast: false,
        values: [
          { id: 1, name: 'S1', state: 'closed' },
          { id: 2, name: 'S2', state: 'closed' },
        ],
      },
      {
        startAt: 2,
        maxResults: 2,
        isLast: false,
        values: [
          { id: 3, name: 'S3', state: 'closed' },
          { id: 4, name: 'S4', state: 'closed' },
        ],
      },
      { startAt: 4, maxResults: 2, isLast: true, values: [{ id: 5, name: 'S5', state: 'closed' }] },
    ];
    let calls = 0;
    const fetchImpl = vi.fn(async () => agileJson(pages[calls++] ?? pages[2]));
    const client = createJiraClient({ ...baseOptions, fetchImpl, sleep: noSleep });

    const closed = await client.listBoardSprints(boardId, 'closed', 3);

    expect(closed.map((sprint) => (sprint as { id: number }).id)).toEqual([1, 2, 3]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('collects every issue in a sprint across pages', async () => {
    const urls: string[] = [];
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      urls.push(String(input));
      const startAt = Number(new URL(String(input)).searchParams.get('startAt'));
      return startAt === 0
        ? agileJson({
            startAt: 0,
            maxResults: 2,
            total: 3,
            issues: [syntheticIssue('SYN-A'), syntheticIssue('SYN-B')],
          })
        : agileJson({ startAt: 2, maxResults: 2, total: 3, issues: [syntheticIssue('SYN-C')] });
    });
    const client = createJiraClient({ ...baseOptions, fetchImpl, sleep: noSleep });

    const issues = await client.sprintIssues(boardId, 7);

    expect(issues).toHaveLength(3);
    expect(urls[0]).toContain('/rest/agile/1.0/board/101/sprint/7/issue');
  });

  it('does not retry an Agile authentication failure', async () => {
    const fetchImpl = vi.fn(async () => new Response('no', { status: 401 }));
    const client = createJiraClient({ ...baseOptions, fetchImpl, sleep: noSleep });
    await expect(client.listBoardSprints(boardId, 'active', 1)).rejects.toMatchObject({
      kind: 'authentication',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe('Jira normalization: sprint records', () => {
  const fieldIds = { sprint: 'customfield_10020', storyPoints: 'customfield_10016' };
  const sprintPayload = (sprint: unknown, changelog?: unknown) => {
    const issue = syntheticIssue('SYN-S1', { changelog });
    (issue.fields as Record<string, unknown>)[fieldIds.sprint] = sprint;
    return issue;
  };

  it('normalizes valid sprint membership into typed records', () => {
    const sprint = [{ id: 7, name: 'Sprint 7', state: 'active' }];
    const result = normalizeIssues([sprintPayload(sprint)], mappings, fieldIds);
    expect(result.issues[0]?.sprints).toEqual([{ id: 7, name: 'Sprint 7', state: 'active' }]);
  });

  it('treats an absent sprint field as no membership, not as unknown', () => {
    const result = normalizeIssues([sprintPayload(null)], mappings, fieldIds);
    expect(result.issues[0]?.sprints).toEqual([]);
  });

  it('marks membership unknown when the sprint field has an invalid shape', () => {
    const result = normalizeIssues(
      [sprintPayload([{ id: 'seven', name: 'Sprint 7', state: 'active' }])],
      mappings,
      fieldIds,
    );
    expect(result.issues[0]?.sprints).toBeNull();
  });

  it('derives added and removed sprint IDs from the changelog', () => {
    const changelog = {
      total: 1,
      histories: [
        {
          created: '2026-11-24T09:00:00+05:30',
          items: [{ field: fieldIds.sprint, fromString: '7', toString: '7,8' }],
        },
        {
          created: '2026-11-25T09:00:00+05:30',
          items: [{ field: fieldIds.sprint, fromString: '7,8', toString: '8' }],
        },
      ],
    };
    const result = normalizeIssues([sprintPayload([], changelog)], mappings, fieldIds);
    expect(result.issues[0]?.sprintChanges).toEqual([
      { at: '2026-11-24T09:00:00+05:30', addedSprintIds: [8], removedSprintIds: [] },
      { at: '2026-11-25T09:00:00+05:30', addedSprintIds: [], removedSprintIds: [7] },
    ]);
  });

  it('reports sprint history as unavailable when a changelog value cannot be read', () => {
    const changelog = {
      total: 1,
      histories: [
        {
          created: '2026-11-24T09:00:00+05:30',
          items: [{ field: fieldIds.sprint, fromString: 'not-an-id', toString: '7' }],
        },
      ],
    };
    const result = normalizeIssues([sprintPayload([], changelog)], mappings, fieldIds);
    expect(result.issues[0]?.sprintChanges).toBeNull();
  });
});
