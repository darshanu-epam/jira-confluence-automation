import { apiClient } from '../../api/client';

export type RunStatus = 'queued' | 'running' | 'succeeded' | 'incomplete' | 'failed';
export type ReviewStatus = 'pending_review' | 'reviewed' | 'approved';
export type SourceMode = 'live' | 'mock';

export interface RunSummary {
  id: string;
  parentRunId: string | null;
  periodStart: string;
  periodEnd: string;
  sourceMode: SourceMode;
  status: RunStatus;
  reviewStatus: ReviewStatus;
  warningCount: number;
  failureCode: string | null;
  requestedAt: string;
}

export interface RunPage {
  items: RunSummary[];
  nextCursor: string | null;
}

export const TERMINAL_STATUSES: readonly RunStatus[] = ['succeeded', 'incomplete', 'failed'];

export const isTerminal = (status: RunStatus): boolean => TERMINAL_STATUSES.includes(status);

// Only an explicit UTC offset is accepted, matching the backend rule.
const OFFSET_PATTERN = /(Z|[+-]\d{2}:\d{2})$/;

export const validateAsOf = (value: string): string | null => {
  if (value.trim() === '') return null;
  if (!OFFSET_PATTERN.test(value)) return 'asOf must include a UTC offset, such as +05:30';
  if (Number.isNaN(Date.parse(value))) return 'asOf is not a valid timestamp';
  if (Date.parse(value) > Date.now()) return 'asOf cannot be in the future';
  return null;
};

export const newIdempotencyKey = (): string => crypto.randomUUID();

// Reporting windows are displayed in Asia/Kolkata, as the specification requires.
const IST_FORMAT = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const formatIst = (isoTimestamp: string): string =>
  IST_FORMAT.format(new Date(isoTimestamp));

export const listRuns = (limit = 25): Promise<RunPage> =>
  apiClient.get<RunPage>(`/report-runs?limit=${String(limit)}`);

export const createRun = (input: { sourceMode: SourceMode; asOf?: string }, key: string) =>
  apiClient.post<RunSummary>(
    '/report-runs',
    input.asOf ? input : { sourceMode: input.sourceMode },
    { 'Idempotency-Key': key },
  );

export const getRun = (id: string): Promise<RunSummary> =>
  apiClient.get<RunSummary>(`/report-runs/${encodeURIComponent(id)}`);
