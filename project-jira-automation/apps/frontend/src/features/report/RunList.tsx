import { useEffect, useState } from 'react';
import { ApiClientError } from '../../api/client';
import { RunStatusLabel } from './RunStatusLabel';
import { formatIst, listRuns, type RunSummary } from './runs';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'empty' }
  | { kind: 'ready'; runs: RunSummary[] }
  | { kind: 'error'; message: string };

const describeError = (error: unknown): string => {
  if (error instanceof ApiClientError) {
    if (error.kind === 'unavailable')
      return 'The service is unavailable. Check that the backend is running.';
    if (error.kind === 'timeout') return 'The service did not respond in time. Try again.';
    return error.message;
  }
  return 'Run history could not be loaded.';
};

export const RunList = () => {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    let active = true;
    listRuns()
      .then((page) => {
        if (!active) return;
        setState(page.items.length === 0 ? { kind: 'empty' } : { kind: 'ready', runs: page.items });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: 'error', message: describeError(error) });
      });
    return () => {
      active = false;
    };
  }, []);

  if (state.kind === 'loading') {
    return <p role="status">Loading report runs…</p>;
  }
  if (state.kind === 'error') {
    return <p role="alert">{state.message}</p>;
  }
  if (state.kind === 'empty') {
    return <p>No report runs yet. Use Generate report to create one.</p>;
  }

  return (
    <table>
      <caption>Report runs, newest first</caption>
      <thead>
        <tr>
          <th scope="col">Period</th>
          <th scope="col">Source</th>
          <th scope="col">Status</th>
          <th scope="col">Warnings</th>
          <th scope="col">Artifacts</th>
        </tr>
      </thead>
      <tbody>
        {state.runs.map((run) => (
          <tr key={run.id}>
            <td>
              {formatIst(run.periodStart)} to {formatIst(run.periodEnd)} (IST)
            </td>
            <td>{run.sourceMode}</td>
            <td>
              <RunStatusLabel status={run.status} />
            </td>
            <td>{run.warningCount}</td>
            <td>Not available yet</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
