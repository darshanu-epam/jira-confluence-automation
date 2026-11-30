import type { RunStatus } from './runs';

const LABELS: Record<RunStatus, string> = {
  queued: 'Queued (waiting for the worker)',
  running: 'Running',
  succeeded: 'Succeeded',
  incomplete: 'Incomplete: some source data was unavailable; not a complete report',
  failed: 'Failed: no usable report was produced',
};

export const RunStatusLabel = ({ status }: { status: RunStatus }) => (
  <span data-status={status}>{LABELS[status]}</span>
);
