// Local Jira stand-in for verification. Serves the endpoints the client calls with the documented
// paging shapes. Credentials are checked so auth handling is exercised; no real site is contacted.
import { createServer } from 'node:http';
import {
  ACTIVE_SPRINT,
  ACTIVE_SPRINT_ISSUES,
  CLOSED_SPRINT_ISSUES,
  CLOSED_SPRINTS,
  SEARCH_ISSUES,
} from './fixtures.mjs';

const EXPECTED_AUTH = `Basic ${Buffer.from(
  `${process.env.MOCK_JIRA_EMAIL ?? 'svc@example.test'}:${process.env.MOCK_JIRA_TOKEN ?? 'MOCK-TOKEN'}`,
).toString('base64')}`;

const page = (items, startAt, maxResults) => items.slice(startAt, startAt + maxResults);

const send = (response, status, body) => {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
};

export const createMockJira = () =>
  createServer((request, response) => {
    if (request.headers.authorization !== EXPECTED_AUTH) {
      send(response, 401, { errorMessages: ['Unauthorized'] });
      return;
    }
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const startAt = Number(url.searchParams.get('startAt') ?? '0');
    const maxResults = Number(url.searchParams.get('maxResults') ?? '50');

    const sprintList = url.pathname.match(/^\/rest\/agile\/1\.0\/board\/(\d+)\/sprint$/);
    if (sprintList) {
      const state = url.searchParams.get('state');
      const sprints = state === 'active' ? [ACTIVE_SPRINT] : state === 'closed' ? CLOSED_SPRINTS : [];
      const values = page(sprints, startAt, maxResults);
      // isLast is the paging signal; total is deliberately omitted, as the real endpoint may do.
      send(response, 200, { startAt, maxResults, isLast: startAt + values.length >= sprints.length, values });
      return;
    }

    const sprintIssues = url.pathname.match(/^\/rest\/agile\/1\.0\/board\/(\d+)\/sprint\/(\d+)\/issue$/);
    if (sprintIssues) {
      const sprintId = Number(sprintIssues[2]);
      const issues = sprintId === ACTIVE_SPRINT.id ? ACTIVE_SPRINT_ISSUES : (CLOSED_SPRINT_ISSUES[sprintId] ?? []);
      send(response, 200, { startAt, maxResults, total: issues.length, issues: page(issues, startAt, maxResults) });
      return;
    }

    if (url.pathname === '/rest/api/3/search') {
      send(response, 200, { startAt, maxResults, total: SEARCH_ISSUES.length, issues: page(SEARCH_ISSUES, startAt, maxResults) });
      return;
    }

    send(response, 404, { errorMessages: ['Not found'] });
  });

// Runs as a standalone process when started directly.
if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`) {
  // Inside the demo container the site must be reachable from the worker, so the bind address is
  // configurable. Locally it defaults to loopback; the container sets all interfaces and publishes nothing.
  const port = Number(process.env.MOCK_JIRA_PORT ?? '8081');
  const host = process.env.MOCK_JIRA_HOST ?? '127.0.0.1';
  createMockJira().listen(port, host, () => {
    console.info(`Mock Jira listening on ${host}:${String(port)}`);
  });
}
