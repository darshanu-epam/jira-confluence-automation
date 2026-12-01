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

type Mappings = Pick<ApplicationConfiguration['jira'], 'issueTypes' | 'priorityMap' | 'statusMap'>;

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

export const normalizeIssues = (
  payloads: readonly unknown[],
  mappings: Mappings,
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
    });
  });

  return { issues, warnings, rejected };
};
