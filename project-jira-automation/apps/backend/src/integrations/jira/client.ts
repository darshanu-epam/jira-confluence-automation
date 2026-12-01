// Jira Cloud search client. Credentials are passed in from protected runtime settings and are
// never logged or included in errors. Retries apply only to transient failures.

export const CONNECT_TIMEOUT_MS = 5000;
export const RESPONSE_TIMEOUT_MS = 30000;
export const MAX_ATTEMPTS = 3;
export const MAX_RETRY_AFTER_MS = 30000;

export type JiraFailureKind =
  | 'authentication'
  | 'permission'
  | 'validation'
  | 'rate_limited'
  | 'upstream'
  | 'timeout'
  | 'network';

export class JiraError extends Error {
  readonly kind: JiraFailureKind;
  readonly status: number | null;
  readonly attempts: number;

  constructor(kind: JiraFailureKind, status: number | null, attempts: number, message: string) {
    super(message);
    this.name = 'JiraError';
    this.kind = kind;
    this.status = status;
    this.attempts = attempts;
  }
}

export interface JiraSearchOptions {
  jql: string;
  fields: readonly string[];
  expand?: readonly string[];
  maxResults?: number;
}

export interface JiraPage {
  issues: unknown[];
  total: number;
  startAt: number;
}

export interface JiraClientOptions {
  siteUrl: string;
  email: string;
  apiToken: string;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  connectTimeoutMs?: number;
  responseTimeoutMs?: number;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const parseRetryAfter = (value: string | null): number | null => {
  if (value === null) return null;
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
};

const classify = (status: number): JiraFailureKind => {
  if (status === 401) return 'authentication';
  if (status === 403) return 'permission';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'upstream';
  return 'validation';
};

const isRetryable = (kind: JiraFailureKind): boolean =>
  kind === 'rate_limited' || kind === 'upstream' || kind === 'timeout' || kind === 'network';

export const createJiraClient = (options: JiraClientOptions) => {
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? defaultSleep;
  const random = options.random ?? Math.random;
  const responseTimeoutMs = options.responseTimeoutMs ?? RESPONSE_TIMEOUT_MS;
  const authorization = `Basic ${Buffer.from(`${options.email}:${options.apiToken}`).toString('base64')}`;

  const attemptOnce = async (url: string): Promise<JiraPage> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), responseTimeoutMs);
    let response: Response;
    try {
      response = await fetchImpl(url, {
        method: 'GET',
        headers: { Accept: 'application/json', Authorization: authorization },
        signal: controller.signal,
      });
    } catch (error) {
      const aborted = error instanceof DOMException && error.name === 'AbortError';
      throw new JiraError(
        aborted ? 'timeout' : 'network',
        null,
        0,
        aborted ? 'Jira did not respond in time' : 'Jira is unreachable',
      );
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      const kind = classify(response.status);
      const retryAfter = parseRetryAfter(response.headers.get('retry-after'));
      throw Object.assign(
        new JiraError(kind, response.status, 0, `Jira returned HTTP ${String(response.status)}`),
        {
          retryAfter,
        },
      );
    }

    const body = (await response.json().catch(() => null)) as {
      issues?: unknown;
      total?: unknown;
      startAt?: unknown;
    } | null;
    if (
      !body ||
      !Array.isArray(body.issues) ||
      typeof body.total !== 'number' ||
      typeof body.startAt !== 'number'
    ) {
      throw new JiraError(
        'validation',
        response.status,
        0,
        'Jira returned an unexpected response shape',
      );
    }
    return { issues: body.issues, total: body.total, startAt: body.startAt };
  };

  // Attempts are bounded; backoff is exponential with jitter, and Retry-After wins when present.
  const withRetry = async <T>(work: () => Promise<T>): Promise<T> => {
    let lastError: unknown;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      try {
        return await work();
      } catch (error) {
        lastError = error;
        const kind = error instanceof JiraError ? error.kind : null;
        if (!kind || !isRetryable(kind) || attempt === MAX_ATTEMPTS) {
          if (error instanceof JiraError) {
            throw new JiraError(error.kind, error.status, attempt, error.message);
          }
          throw error;
        }
        const retryAfter = (error as { retryAfter?: number | null }).retryAfter ?? null;
        const backoff = Math.min(1000 * 2 ** (attempt - 1), 8000) * (0.5 + random());
        await sleep(retryAfter ?? backoff);
      }
    }
    throw lastError;
  };

  const searchPage = (search: JiraSearchOptions, startAt: number): Promise<JiraPage> => {
    const params = new URLSearchParams({
      jql: search.jql,
      fields: search.fields.join(','),
      startAt: String(startAt),
      maxResults: String(search.maxResults ?? 50),
      expand: (search.expand ?? []).join(','),
    });
    const url = `${options.siteUrl.replace(/\/$/, '')}/rest/api/3/search?${params.toString()}`;
    return withRetry(() => attemptOnce(url));
  };

  // Collects every page. A missing or inconsistent total stops collection rather than guessing.
  const searchAll = async (search: JiraSearchOptions): Promise<unknown[]> => {
    const collected: unknown[] = [];
    let startAt = 0;
    for (;;) {
      const page = await searchPage(search, startAt);
      collected.push(...page.issues);
      if (page.issues.length === 0 || collected.length >= page.total) {
        return collected;
      }
      startAt += page.issues.length;
    }
  };

  // Agile list responses use isLast and values, and total is not always present, so paging follows
  // isLast and stops on an empty page rather than trusting a total.
  const agileGet = (path: string, params: Record<string, string>): Promise<unknown> => {
    const query = new URLSearchParams(params).toString();
    const url = `${options.siteUrl.replace(/\/$/, '')}${path}${query ? `?${query}` : ''}`;
    return withRetry(() => attemptAgile(url));
  };

  const attemptAgile = async (url: string): Promise<unknown> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), responseTimeoutMs);
    let response: Response;
    try {
      response = await fetchImpl(url, {
        method: 'GET',
        headers: { Accept: 'application/json', Authorization: authorization },
        signal: controller.signal,
      });
    } catch (error) {
      const aborted = error instanceof DOMException && error.name === 'AbortError';
      throw new JiraError(
        aborted ? 'timeout' : 'network',
        null,
        0,
        aborted ? 'Jira did not respond in time' : 'Jira is unreachable',
      );
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok) {
      const retryAfter = parseRetryAfter(response.headers.get('retry-after'));
      throw Object.assign(
        new JiraError(
          classify(response.status),
          response.status,
          0,
          `Jira returned HTTP ${String(response.status)}`,
        ),
        { retryAfter },
      );
    }
    const body: unknown = await response.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      throw new JiraError(
        'validation',
        response.status,
        0,
        'Jira returned an unexpected response shape',
      );
    }
    return body;
  };

  // Lists sprints of a board in one state, newest first, up to limit. Pages follow isLast.
  const listBoardSprints = async (
    boardId: number,
    state: 'active' | 'closed',
    limit: number,
  ): Promise<unknown[]> => {
    const collected: unknown[] = [];
    let startAt = 0;
    for (;;) {
      const body = (await agileGet(`/rest/agile/1.0/board/${String(boardId)}/sprint`, {
        state,
        startAt: String(startAt),
        maxResults: String(Math.min(50, limit)),
      })) as { values?: unknown; isLast?: unknown };
      if (!Array.isArray(body.values)) {
        throw new JiraError('validation', null, 0, 'Jira returned an unexpected sprint list shape');
      }
      collected.push(...body.values);
      if (body.isLast === true || body.values.length === 0 || collected.length >= limit) {
        return collected.slice(0, limit);
      }
      startAt += body.values.length;
    }
  };

  // Collects every issue in a sprint. Stops on an empty page; total is used only as an upper bound
  // when present, so a missing or wrong total cannot make collection run forever.
  const sprintIssues = async (boardId: number, sprintId: number): Promise<unknown[]> => {
    const collected: unknown[] = [];
    let startAt = 0;
    for (;;) {
      const body = (await agileGet(
        `/rest/agile/1.0/board/${String(boardId)}/sprint/${String(sprintId)}/issue`,
        { startAt: String(startAt), maxResults: '50' },
      )) as { issues?: unknown; total?: unknown };
      if (!Array.isArray(body.issues)) {
        throw new JiraError(
          'validation',
          null,
          0,
          'Jira returned an unexpected sprint issue shape',
        );
      }
      collected.push(...body.issues);
      if (
        body.issues.length === 0 ||
        (typeof body.total === 'number' && collected.length >= body.total)
      ) {
        return collected;
      }
      startAt += body.issues.length;
    }
  };

  return { searchAll, searchPage, listBoardSprints, sprintIssues };
};
