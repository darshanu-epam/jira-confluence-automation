import type { Availability, IncidentMetrics } from '../metrics/incidents.js';
import type { RequestCounts } from '../metrics/requests.js';
import type { SprintMetrics } from '../metrics/sprint.js';

// Versioned report model. The deck, metrics JSON, and narrative are all rendered from this one
// object, so every stakeholder output agrees. It carries no per-person workload and no raw issue
// histories; the only issue-level detail allowed here is what the specification permits.

export const REPORT_MODEL_VERSION = 1;

export interface ReportWindow {
  start: string;
  end: string;
}

export interface ReportSection<T> {
  // Values keep their availability state, so an unavailable value is never shown as zero.
  current: T;
  previous: T | null;
}

export interface ReportModel {
  schemaVersion: typeof REPORT_MODEL_VERSION;
  runId: string;
  generatedAt: string;
  windows: { current: ReportWindow; previous: ReportWindow | null };
  dataAvailability: {
    jira: 'available' | 'unavailable';
    confluence: 'unavailable';
    activeSprint: 'available' | 'unavailable';
  };
  incidents: ReportSection<IncidentSummary | null>;
  sla: ReportSection<SlaSummary | null>;
  problems: ReportSection<RequestCounts | null>;
  serviceRequests: ReportSection<RequestCounts | null>;
  sprint: SprintMetrics | null;
  // RAID is out of scope for the prototype; it is always shown as not part of this release.
  raid: { status: 'out_of_scope' };
  // Only permitted breach/blocker detail may appear here (issue key and summary, nothing else).
  breaches: { issueKey: string; metric: 'response' | 'resolution'; priority: string }[];
  // Commentary is manager-entered text; it is included verbatim and never generated as fact.
  commentary: { highlights: string[]; nextSteps: string[]; revisionId: string | null };
  // Every calculated value's source and rule, for the metrics artifact.
  provenance: { metric: string; source: string; calculation: string }[];
}

export type IncidentSummary = Pick<
  IncidentMetrics,
  | 'reported'
  | 'addressed'
  | 'fixed'
  | 'reopened'
  | 'backlogAtStart'
  | 'backlogAtEnd'
  | 'mttaHours'
  | 'mttrHours'
>;

export interface SlaSummary {
  compliancePercent: Availability<number>;
  metCount: Availability<number>;
  breachedCount: Availability<number>;
}

export const availabilityLabel = <T>(value: Availability<T> | null | undefined): string => {
  if (!value) return 'Not collected';
  return value.status === 'available' ? 'Available' : `Unavailable: ${value.reason}`;
};

export const buildReportModel = (
  input: Omit<ReportModel, 'schemaVersion' | 'raid'>,
): ReportModel => ({
  ...input,
  schemaVersion: REPORT_MODEL_VERSION,
  raid: { status: 'out_of_scope' },
});
