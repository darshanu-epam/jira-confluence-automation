import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../api/client';
import { GenerateReport } from './GenerateReport';
import { RunList } from './RunList';
import * as runs from './runs';
import type { RunSummary } from './runs';

const run = (overrides: Partial<RunSummary> = {}): RunSummary => ({
  id: '11111111-1111-4111-8111-111111111111',
  parentRunId: null,
  periodStart: '2026-11-22T18:30:00.000Z',
  periodEnd: '2026-11-27T06:30:00.000Z',
  sourceMode: 'mock',
  status: 'queued',
  reviewStatus: 'pending_review',
  warningCount: 0,
  failureCode: null,
  requestedAt: '2026-11-30T10:00:00.000Z',
  ...overrides,
});

describe('run history', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('formats period boundaries in Asia/Kolkata', () => {
    // Monday 00:00 IST is 18:30 UTC on the previous day.
    expect(runs.formatIst('2026-11-22T18:30:00.000Z')).toMatch(/23 Nov 2026, 12:00\s?am/);
  });

  it('shows a loading state before the request resolves', () => {
    vi.spyOn(runs, 'listRuns').mockReturnValue(new Promise(() => {}));
    render(<RunList />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading report runs');
  });

  it('shows an empty state with no runs', async () => {
    vi.spyOn(runs, 'listRuns').mockResolvedValue({ items: [], nextCursor: null });
    render(<RunList />);
    expect(await screen.findByText(/No report runs yet/)).toBeInTheDocument();
  });

  it('shows the run period, source, status, warnings, and artifact availability', async () => {
    vi.spyOn(runs, 'listRuns').mockResolvedValue({
      items: [run({ status: 'succeeded', warningCount: 2 })],
      nextCursor: null,
    });
    render(<RunList />);
    const row = (await screen.findByRole('row', { name: /mock/ })) as HTMLElement;
    expect(row).toHaveTextContent('mock');
    expect(row).toHaveTextContent('Succeeded');
    expect(row).toHaveTextContent('2');
    expect(row).toHaveTextContent('Not available yet');
  });

  it('shows an error when the service is unavailable', async () => {
    vi.spyOn(runs, 'listRuns').mockRejectedValue(
      new ApiClientError('unavailable', 0, 'The service is unavailable'),
    );
    render(<RunList />);
    expect(await screen.findByRole('alert')).toHaveTextContent('service is unavailable');
  });

  it('never labels a failed or incomplete run as a completed report', async () => {
    vi.spyOn(runs, 'listRuns').mockResolvedValue({
      items: [run({ id: 'a', status: 'failed' }), run({ id: 'b', status: 'incomplete' })],
      nextCursor: null,
    });
    render(<RunList />);
    await screen.findByText(/Failed: no usable report/);
    expect(screen.getByText(/Incomplete: some source data/)).toBeInTheDocument();
    expect(screen.queryByText('Succeeded')).toBeNull();
  });
});

describe('generate report', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects an asOf without an offset and does not send a request', async () => {
    const create = vi.spyOn(runs, 'createRun');
    render(<GenerateReport />);
    await userEvent.type(screen.getByLabelText(/Reporting as of/), '2026-11-25T10:00:00');
    await userEvent.click(screen.getByRole('button', { name: 'Generate report' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('must include a UTC offset');
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects a future asOf without sending a request', async () => {
    const create = vi.spyOn(runs, 'createRun');
    render(<GenerateReport />);
    await userEvent.type(screen.getByLabelText(/Reporting as of/), '2999-01-01T00:00:00+05:30');
    await userEvent.click(screen.getByRole('button', { name: 'Generate report' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('cannot be in the future');
    expect(create).not.toHaveBeenCalled();
  });

  it('submits a mock run with a fresh idempotency key and shows it as queued', async () => {
    const create = vi.spyOn(runs, 'createRun').mockResolvedValue(run());
    render(<GenerateReport />);
    await userEvent.click(screen.getByRole('button', { name: 'Generate report' }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    const [input, key] = create.mock.calls[0] ?? [];
    expect(input).toEqual({ sourceMode: 'mock' });
    expect(key).toMatch(/^[0-9a-f-]{36}$/);
    expect(await screen.findByText(/Queued \(waiting for the worker\)/)).toBeInTheDocument();
  });

  it('explains an invalid configuration without showing a success state', async () => {
    vi.spyOn(runs, 'createRun').mockRejectedValue(
      new ApiClientError('configurationInvalid', 422, 'No valid active configuration exists'),
    );
    render(<GenerateReport />);
    await userEvent.click(screen.getByRole('button', { name: 'Generate report' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'active configuration is missing or invalid',
    );
    expect(screen.queryByText(/Report generated/)).toBeNull();
  });

  it('shows a successful mock run as generated once polling reaches succeeded', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(runs, 'createRun').mockResolvedValue(run({ status: 'queued' }));
    vi.spyOn(runs, 'getRun').mockResolvedValue(run({ status: 'succeeded' }));
    render(<GenerateReport />);
    await userEvent.click(screen.getByRole('button', { name: 'Generate report' }));
    await vi.advanceTimersByTimeAsync(2500);
    expect(await screen.findByText('Report generated.')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('shows a failed terminal state from polling and does not call it complete', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(runs, 'createRun').mockResolvedValue(run({ status: 'queued' }));
    vi.spyOn(runs, 'getRun').mockResolvedValue(
      run({ status: 'failed', failureCode: 'SOURCE_UNAVAILABLE' }),
    );
    render(<GenerateReport />);
    await userEvent.click(screen.getByRole('button', { name: 'Generate report' }));
    await vi.advanceTimersByTimeAsync(2500);
    expect(await screen.findByText(/Failed: no usable report/)).toBeInTheDocument();
    expect(screen.queryByText(/Report generated/)).toBeNull();
    vi.useRealTimers();
  });
});
