// Synthetic Jira payloads for tests. They contain no real customer data and no credentials.

type Mappings = {
  issueTypes: {
    incident: string[];
    problem: string[];
    serviceRequest: string[];
    bug: string[];
    plannedWork: string[];
  };
  priorityMap: Record<string, 'P1' | 'P2' | 'P3' | 'P4'>;
  statusMap: Record<string, 'todo' | 'inProgress' | 'waiting' | 'blocked' | 'done'>;
};

export const mappings: Mappings = {
  issueTypes: {
    incident: ['Incident'],
    problem: ['Problem'],
    serviceRequest: ['Service Request'],
    bug: ['Bug'],
    plannedWork: ['Story'],
  },
  priorityMap: { Highest: 'P1', High: 'P2', Medium: 'P3', Low: 'P4' },
  statusMap: { 'To Do': 'todo', 'In Progress': 'inProgress', Done: 'done' },
};

export const syntheticIssue = (
  key: string,
  overrides: {
    issuetype?: string;
    priority?: string | null;
    status?: string;
    changelog?: unknown;
  } = {},
): Record<string, unknown> => ({
  key,
  fields: {
    issuetype: { name: overrides.issuetype ?? 'Incident' },
    priority: overrides.priority === null ? null : { name: overrides.priority ?? 'High' },
    status: { name: overrides.status ?? 'In Progress' },
    created: '2026-11-23T09:00:00+05:30',
    resolutiondate: null,
    assignee: { accountId: 'SYN-USER-01' },
  },
  changelog: overrides.changelog,
});

export const completeChangelog = {
  total: 1,
  histories: [
    {
      created: '2026-11-23T10:00:00+05:30',
      items: [{ field: 'status', fromString: 'To Do', toString: 'In Progress' }],
    },
  ],
};

export const jsonPage = (issues: unknown[], total: number, startAt: number): Response =>
  new Response(JSON.stringify({ issues, total, startAt, maxResults: issues.length }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
