import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiClientError } from '../../api/client';
import { RunStatusLabel } from './RunStatusLabel';
import {
  createRun,
  getRun,
  isTerminal,
  newIdempotencyKey,
  validateAsOf,
  type RunSummary,
  type SourceMode,
} from './runs';

// Polling follows the spec: start at 2 seconds, back off to at most 10 seconds.
const POLL_START_MS = 2000;
const POLL_MAX_MS = 10000;

const messageFor = (error: unknown): string => {
  if (error instanceof ApiClientError) {
    switch (error.kind) {
      case 'configurationInvalid':
        return 'The active configuration is missing or invalid, so no run was created. Run the local bootstrap command.';
      case 'validation':
        return error.message;
      case 'unavailable':
        return 'The service is unavailable. No run was created.';
      case 'timeout':
        return 'The service did not respond in time. Check Run history before retrying.';
      default:
        return error.message;
    }
  }
  return 'The request failed. No run was created.';
};

export const GenerateReport = () => {
  const [sourceMode, setSourceMode] = useState<SourceMode>('mock');
  const [asOf, setAsOf] = useState('');
  const [asOfError, setAsOfError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [run, setRun] = useState<RunSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pollDelay = useRef(POLL_START_MS);

  // Polls only while the run is non-terminal. The effect re-runs when run changes, so the
  // chain stops once a terminal status arrives or a request fails (which is shown as an error).
  useEffect(() => {
    if (!run || isTerminal(run.status) || error) return;
    const timer = window.setTimeout(() => {
      getRun(run.id)
        .then((latest) => {
          pollDelay.current = Math.min(pollDelay.current * 2, POLL_MAX_MS);
          setRun(latest);
        })
        .catch((caught: unknown) => {
          // Stop polling on an explicit error; never treat it as success.
          setError(messageFor(caught));
        });
    }, pollDelay.current);
    return () => window.clearTimeout(timer);
  }, [run, error]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = validateAsOf(asOf);
    setAsOfError(problem);
    if (problem) return;

    setSubmitting(true);
    setError(null);
    pollDelay.current = POLL_START_MS;
    try {
      const created = await createRun(
        { sourceMode, ...(asOf.trim() ? { asOf: asOf.trim() } : {}) },
        newIdempotencyKey(),
      );
      setRun(created);
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-labelledby="generate-title">
      <h1 id="generate-title">Generate report</h1>
      <form onSubmit={onSubmit} noValidate>
        <fieldset>
          <legend>Source</legend>
          <label>
            <input
              type="radio"
              name="sourceMode"
              value="mock"
              checked={sourceMode === 'mock'}
              onChange={() => setSourceMode('mock')}
            />
            Mock data
          </label>
          <label>
            <input
              type="radio"
              name="sourceMode"
              value="live"
              checked={sourceMode === 'live'}
              onChange={() => setSourceMode('live')}
            />
            Live Jira and Confluence
          </label>
        </fieldset>
        <label>
          Reporting as of (optional, ISO 8601 with offset)
          <input
            name="asOf"
            value={asOf}
            onChange={(event) => setAsOf(event.target.value)}
            aria-invalid={asOfError !== null}
            aria-describedby={asOfError ? 'asof-error' : undefined}
            placeholder="2026-11-25T10:00:00+05:30"
          />
        </label>
        {asOfError && (
          <p id="asof-error" role="alert">
            {asOfError}
          </p>
        )}
        <button type="submit" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Generate report'}
        </button>
      </form>

      {error && <p role="alert">{error}</p>}

      {run && (
        <div role="status" aria-live="polite">
          <p>Run {run.id}</p>
          <p>
            <RunStatusLabel status={run.status} />
          </p>
          {run.status === 'succeeded' && <p>Report generated.</p>}
        </div>
      )}
    </section>
  );
};
