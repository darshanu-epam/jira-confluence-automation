import type { createJiraClient } from '../integrations/jira/client.js';
import {
  normalizeIssues,
  type Mappings,
  type NormalizedIssue,
  type SprintFieldIds,
} from '../integrations/jira/normalize.js';
import type { Availability } from './incidents.js';
import {
  calculateSprintMetrics,
  calculateVelocity,
  type ClosedSprintSummary,
  type SprintMetrics,
} from './sprint.js';

type JiraClient = ReturnType<typeof createJiraClient>;

// Collects the active sprint and closed-sprint history for velocity, then calculates sprint metrics.
// Missing data is reported as unavailable with a reason, never as zero.

// Velocity uses the three most recent usable closed sprints. Unusable sprints (no points, incomplete
// membership) are skipped, so collection looks at a bounded window of recent closed sprints.
export const VELOCITY_SPRINT_COUNT = 3;
export const CLOSED_SPRINT_WINDOW = 6;

export interface SprintCollectionInput {
  boardId: number;
  mappings: Mappings;
  fieldIds: SprintFieldIds;
  doneStatusNames: ReadonlySet<string>;
  evaluationAt: Date;
}

export interface SprintCollectionResult {
  activeSprint: { id: number; name: string } | null;
  metrics: SprintMetrics | null;
  velocity: Availability<number>;
  unavailableReason: string | null;
}

const unavailable = <T>(reason: string): Availability<T> => ({ status: 'unavailable', reason });

const toDate = (value: unknown): Date | null => {
  if (typeof value !== 'string') return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

// Board sprint objects carry id, name, state and optional dates. Malformed entries are skipped
// and counted as unusable rather than guessed at.
const parseBoardSprint = (
  raw: unknown,
): { id: number; name: string; state: string; start: Date | null; end: Date | null } | null => {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (
    typeof value.id !== 'number' ||
    typeof value.name !== 'string' ||
    typeof value.state !== 'string'
  ) {
    return null;
  }
  return {
    id: value.id,
    name: value.name,
    state: value.state,
    start: toDate(value.startDate),
    end: toDate(value.endDate ?? value.completeDate),
  };
};

// Completed points are the story points of issues in the configured done group. When no done
// issue carries points, the value is null (unusable), never zero.
const summarizeClosedSprint = (
  sprintId: number,
  closedAt: Date,
  issues: readonly NormalizedIssue[],
): ClosedSprintSummary => {
  const pointed = issues.filter(
    (issue) => issue.statusGroup === 'done' && issue.storyPoints !== null,
  );
  return {
    sprintId,
    closedAt,
    completedPoints:
      pointed.length > 0 ? pointed.reduce((sum, issue) => sum + (issue.storyPoints ?? 0), 0) : null,
    membershipComplete: issues.every((issue) => issue.sprints !== null),
  };
};

export const collectSprintMetrics = async (
  client: JiraClient,
  input: SprintCollectionInput,
): Promise<SprintCollectionResult> => {
  const activeRaw = await client.listBoardSprints(input.boardId, 'active', 1);
  const active = activeRaw.map(parseBoardSprint).find((sprint) => sprint !== null) ?? null;

  if (!active) {
    return {
      activeSprint: null,
      metrics: null,
      velocity: unavailable('No active sprint on the configured board'),
      unavailableReason: 'No active sprint on the configured board',
    };
  }

  const issuePayloads = await client.sprintIssues(input.boardId, active.id);
  const normalized = normalizeIssues(issuePayloads, input.mappings, input.fieldIds);
  const issues: NormalizedIssue[] = normalized.issues;

  const metrics = calculateSprintMetrics({
    sprint: { id: active.id, name: active.name, start: active.start, end: active.end },
    issues,
    evaluationAt: input.evaluationAt,
    doneStatusNames: input.doneStatusNames,
  });

  const closedRaw = await client.listBoardSprints(input.boardId, 'closed', CLOSED_SPRINT_WINDOW);
  const closed: ClosedSprintSummary[] = [];
  for (const raw of closedRaw) {
    const sprint = parseBoardSprint(raw);
    if (!sprint?.end) continue;
    const closedIssues = await client.sprintIssues(input.boardId, sprint.id);
    const closedNormalized = normalizeIssues(closedIssues, input.mappings, input.fieldIds);
    closed.push(summarizeClosedSprint(sprint.id, sprint.end, closedNormalized.issues));
  }

  return {
    activeSprint: { id: active.id, name: active.name },
    metrics,
    velocity: calculateVelocity(closed),
    unavailableReason: null,
  };
};
