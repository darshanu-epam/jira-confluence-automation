export const RUN_STATUSES = ['queued', 'running', 'succeeded', 'incomplete', 'failed'] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

export const TERMINAL_RUN_STATUSES: readonly RunStatus[] = ['succeeded', 'incomplete', 'failed'];

const ALLOWED_TRANSITIONS: Readonly<Record<RunStatus, readonly RunStatus[]>> = {
  queued: ['running', 'failed'],
  running: ['succeeded', 'incomplete', 'failed'],
  succeeded: [],
  incomplete: [],
  failed: [],
};

export class InvalidRunTransitionError extends Error {
  readonly from: RunStatus;
  readonly to: RunStatus;

  constructor(from: RunStatus, to: RunStatus) {
    super(`A run cannot move from ${from} to ${to}`);
    this.name = 'InvalidRunTransitionError';
    this.from = from;
    this.to = to;
  }
}

export const isTerminal = (status: RunStatus): boolean => TERMINAL_RUN_STATUSES.includes(status);

export const assertTransition = (from: RunStatus, to: RunStatus): void => {
  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    throw new InvalidRunTransitionError(from, to);
  }
};
