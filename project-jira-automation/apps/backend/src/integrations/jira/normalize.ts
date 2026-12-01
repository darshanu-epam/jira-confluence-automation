import { z } from 'zod';
import type { ApplicationConfiguration } from '@jira-confluence-automation/shared';

// Raw Jira payloads are validated at the boundary; unknown extra fields are ignored, but any
// field this module depends on must be present and well-typed.
const rawIssueSchema = z.object({
  key: z.string().min(1),
  fields: z.object({
    issuetype: z.object({ name: z.string().min(1) }),
    priority: z
      .object({ name: z.string().min(1) })
      .nullable()
      .optional(),
    status: z.object({ name: z.string().min(1) }),
    created: z.iso.datetime({ offset: true }),
    resolutiondate: z.iso.datetime({ offset: true }).nullable().optional(),
    assignee: z
      .object({ accountId: z.string().min(1) })
      .nullable()
      .optional(),
  }),
  changelog: z
    .object({
      histories: z.array(
        z.object({
          created: z.iso.datetime({ offset: true }),
          items: z.array(
            z.object({
              field: z.string(),
              fromString: z.string().nullable(),
              toString: z.string().nullable(),
            }),
          ),
        }),
      ),
      total: z.number().int().nonnegative().optional(),
    })
    .optional(),
});

export type RawIssue = z.infer<typeof rawIssueSchema>;

// A sprint field value as Jira returns it: an array of sprint objects with a numeric ID and state.
const sprintSchema = z.object({
  id: z.number().int(),
  name: z.string().min(1),
  state: z.enum(['future', 'active', 'closed']),
});

export interface SprintRecord {
  id: number;
  name: string;
  state: 'future' | 'active' | 'closed';
}

// Sprint membership changes come from the changelog's "Sprint" field history.
export interface SprintChange {
  at: string;
  addedSprintIds: number[];
  removedSprintIds: number[];
}

export const parseSprintField = (value: unknown): SprintRecord[] | null => {
  if (value === null || value === undefined) return [];
  const parsed = z.array(sprintSchema).safeParse(value);
  return parsed.success ? parsed.data : null;
};

// Story points are a number when present. A missing or non-numeric value is null, never zero.
export const parseStoryPoints = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;

export type NormalizedPriority = 'P1' | 'P2' | 'P3' | 'P4' | 'unmapped';
export type NormalizedStatusGroup =
  | 'todo'
  | 'inProgress'
  | 'waiting'
  | 'blocked'
  | 'done'
  | 'unmapped';
export type IssueCategory =
  | 'incident'
  | 'problem'
  | 'serviceRequest'
  | 'bug'
  | 'plannedWork'
  | 'other';

export interface StatusTransition {
  at: string;
  from: string | null;
  to: string | null;
}

export interface NormalizedIssue {
  key: string;
  category: IssueCategory;
  priority: NormalizedPriority;
  statusGroup: NormalizedStatusGroup;
  statusName: string;
  createdAt: string;
  resolvedAt: string | null;
  assigneeId: string | null;
  transitions: StatusTransition[];
  // False when the changelog was truncated by Jira, so transition-based metrics are incomplete.
  changelogComplete: boolean;
  // Current sprint membership, or null when the sprint field could not be read.
  sprints: SprintRecord[] | null;
  // Sprint membership changes from the changelog, or null when history is incomplete.
  sprintChanges: SprintChange[] | null;
  // Story points, or null when the configured field is missing or non-numeric.
  storyPoints: number | null;
}

export interface SprintFieldIds {
  sprint: string;
  storyPoints: string;
}

export interface NormalizationWarning {
  issueKey: string;
  code: 'unmapped_priority' | 'unmapped_status' | 'unmapped_issue_type' | 'incomplete_changelog';
  value: string | null;
}

export interface NormalizationResult {
  issues: NormalizedIssue[];
  warnings: NormalizationWarning[];
  rejected: { index: number; reason: string }[];
}

export type Mappings = Pick<
  ApplicationConfiguration['jira'],
  'issueTypes' | 'priorityMap' | 'statusMap'
>;

const categoryFor = (issueTypeName: string, mappings: Mappings): IssueCategory => {
  const groups: [IssueCategory, readonly string[]][] = [
    ['incident', mappings.issueTypes.incident],
    ['problem', mappings.issueTypes.problem],
    ['serviceRequest', mappings.issueTypes.serviceRequest],
    ['bug', mappings.issueTypes.bug],
    ['plannedWork', mappings.issueTypes.plannedWork],
  ];
  for (const [category, names] of groups) {
    if (names.includes(issueTypeName)) return category;
  }
  return 'other';
};

const priorityFor = (name: string | null | undefined, mappings: Mappings): NormalizedPriority => {
  if (!name) return 'unmapped';
  return mappings.priorityMap[name] ?? 'unmapped';
};

const statusGroupFor = (name: string, mappings: Mappings): NormalizedStatusGroup =>
  mappings.statusMap[name] ?? 'unmapped';

const transitionsOf = (raw: RawIssue): StatusTransition[] =>
  (raw.changelog?.histories ?? []).flatMap((history) =>
    history.items
      .filter((item) => item.field === 'status')
      .map((item) => ({ at: history.created, from: item.fromString, to: item.toString })),
  );

// A changelog is complete only when Jira reports every history it has; a total larger than the
// returned histories means some were truncated.
const changelogIsComplete = (raw: RawIssue): boolean => {
  if (!raw.changelog) return false;
  if (raw.changelog.total === undefined) return true;
  return raw.changelog.histories.length >= raw.changelog.total;
};

// Custom fields are read by configured ID from the raw issue's `fields` object.
const customField = (payload: unknown, fieldId: string): unknown => {
  const fields = (payload as { fields?: Record<string, unknown> }).fields;
  return fields ? fields[fieldId] : undefined;
};

// Sprint changes are the changelog entries for the sprint field, each listing sprint IDs added and
// removed. Returns null when any history entry cannot be read, so the caller reports it unavailable.
const sprintChangesOf = (
  payload: Record<string, unknown>,
  sprintField: string,
): SprintChange[] | null => {
  const changelog = payload.changelog as { histories?: unknown } | undefined;
  if (!changelog || !Array.isArray(changelog.histories)) return null;
  const changes: SprintChange[] = [];
  for (const history of changelog.histories) {
    const entry = history as { created?: unknown; items?: unknown };
    if (typeof entry.created !== 'string' || !Array.isArray(entry.items)) return null;
    for (const item of entry.items as {
      field?: unknown;
      fromString?: unknown;
      toString?: unknown;
    }[]) {
      if (item.field !== sprintField) continue;
      const before = parseSprintIds(item.fromString);
      const after = parseSprintIds(item.toString);
      if (before === null || after === null) return null;
      changes.push({
        at: entry.created,
        addedSprintIds: after.filter((id) => !before.includes(id)),
        removedSprintIds: before.filter((id) => !after.includes(id)),
      });
    }
  }
  return changes;
};

// Changelog sprint values are comma-separated IDs (or names); only numeric IDs are usable.
const parseSprintIds = (value: unknown): number[] | null => {
  if (value === null || value === undefined || value === '') return [];
  if (typeof value !== 'string') return null;
  const ids = value
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  const numbers = ids.map((id) => Number(id));
  return numbers.every((id) => Number.isInteger(id)) ? numbers : null;
};

export const normalizeIssues = (
  payloads: readonly unknown[],
  mappings: Mappings,
  fieldIds?: SprintFieldIds,
): NormalizationResult => {
  const issues: NormalizedIssue[] = [];
  const warnings: NormalizationWarning[] = [];
  const rejected: { index: number; reason: string }[] = [];

  payloads.forEach((payload, index) => {
    const parsed = rawIssueSchema.safeParse(payload);
    if (!parsed.success) {
      // Report the failing field paths only, never the payload content.
      const paths = parsed.error.issues.map((issue) => issue.path.join('.') || 'root').join(', ');
      rejected.push({ index, reason: `missing or malformed fields: ${paths}` });
      return;
    }
    const raw = parsed.data;
    const key = raw.key;

    const category = categoryFor(raw.fields.issuetype.name, mappings);
    if (category === 'other') {
      warnings.push({
        issueKey: key,
        code: 'unmapped_issue_type',
        value: raw.fields.issuetype.name,
      });
    }

    const priorityName = raw.fields.priority?.name ?? null;
    const priority = priorityFor(priorityName, mappings);
    if (priority === 'unmapped') {
      warnings.push({ issueKey: key, code: 'unmapped_priority', value: priorityName });
    }

    const statusName = raw.fields.status.name;
    const statusGroup = statusGroupFor(statusName, mappings);
    if (statusGroup === 'unmapped') {
      warnings.push({ issueKey: key, code: 'unmapped_status', value: statusName });
    }

    const complete = changelogIsComplete(raw);
    if (!complete) {
      warnings.push({ issueKey: key, code: 'incomplete_changelog', value: null });
    }

    issues.push({
      key,
      category,
      priority,
      statusGroup,
      statusName,
      createdAt: raw.fields.created,
      resolvedAt: raw.fields.resolutiondate ?? null,
      assigneeId: raw.fields.assignee?.accountId ?? null,
      transitions: transitionsOf(raw),
      changelogComplete: complete,
      sprints: fieldIds ? parseSprintField(customField(payload, fieldIds.sprint)) : null,
      sprintChanges: fieldIds
        ? sprintChangesOf(payload as Record<string, unknown>, fieldIds.sprint)
        : null,
      storyPoints: fieldIds ? parseStoryPoints(customField(payload, fieldIds.storyPoints)) : null,
    });
  });

  return { issues, warnings, rejected };
};
