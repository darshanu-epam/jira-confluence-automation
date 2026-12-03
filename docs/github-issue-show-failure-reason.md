# Show the failure reason for failed report runs in the run list

## Summary

When a report run fails, the run list shows the same generic message for every cause: "Failed: no usable report was produced". The specific failure code (for example `JIRA_CREDENTIALS_MISSING`) is recorded only on the durable job, so users cannot tell why a run failed. This issue makes the failure code visible in the UI.

## Background

- A run is shown in the run list at [RunList.tsx](project-jira-automation/apps/frontend/src/features/report/RunList.tsx). Its status is rendered by [RunStatusLabel.tsx](project-jira-automation/apps/frontend/src/features/report/RunStatusLabel.tsx), which maps `failed` to a fixed string.
- The API returns each run as a `ReportRun` with a `failureCode` field, read from `report_runs.failure_code` in [run-repository.ts](project-jira-automation/apps/backend/src/storage/run-repository.ts).
- When a job fails permanently, [processor.ts](project-jira-automation/apps/backend/src/jobs/processor.ts) sets the run to `failed` but does not write the code to `report_runs.failure_code`. The code is written only to `durable_jobs.last_failure_code` by [queue.ts](project-jira-automation/apps/backend/src/jobs/queue.ts).
- As a result, `report_runs.failure_code` is always null, and the UI has no reason to show.

## Steps to reproduce

1. Start the default stack: `docker compose up -d` in `project-jira-automation/`. `MOCK_REPORT` defaults to `0`.
2. Open http://127.0.0.1:5173/generate, keep **Mock data**, and click **Generate report**.
3. Wait for the run to finish. The run list shows "Failed: no usable report was produced".
4. Query `select last_failure_code from durable_jobs order by created_at desc limit 1;` and `select failure_code from report_runs order by requested_at desc limit 1;`. The first returns `JIRA_CREDENTIALS_MISSING`; the second returns null.

## Expected behavior

- The run list shows the failure reason for each failed run, next to the status label.
- The reason is a short, human-readable message for each known code. Unknown codes show the raw code.
- The failure reason never includes secrets, tokens, or raw Jira responses.

## Proposed approach

1. **Backend:** When `processOnce` marks a run `failed` after a permanent failure, also write the job's failure code to `report_runs.failure_code`. Do this in the same transaction or ordered update as the status change, and keep the ownership check.
2. **Shared mapping:** Add a map from known failure codes (`JIRA_CREDENTIALS_MISSING`, `JOB_UNEXPECTED`, and any others in the code) to user-facing messages. Put it where the frontend and backend can both use it, or return the code and let the frontend map it.
3. **Frontend:** In `RunList`, show the mapped reason for `failed` runs with a non-null `failureCode`. Keep the existing status label text.
4. **Tests:** Add unit tests with the existing test files, not new ones.

## Acceptance criteria

- [ ] A permanently failed run has `report_runs.failure_code` set to the same code as `durable_jobs.last_failure_code`.
- [ ] The processor test in `apps/backend/src/jobs/jobs.test.ts` verifies that a failed job writes the failure code to the run. This test fails before the change.
- [ ] A failed run with `failureCode: 'JIRA_CREDENTIALS_MISSING'` renders the mapped reason in `RunList`. Add a test in `apps/frontend/src/features/report/report.test.tsx`.
- [ ] A failed run with an unknown code renders the raw code.
- [ ] A succeeded or incomplete run does not show a failure reason.
- [ ] The existing status label text ("Failed: no usable report was produced") is unchanged.
- [ ] Existing tests still pass: `npm run test:unit` and `npm run typecheck` in `project-jira-automation/`.
- [ ] No secrets or raw Jira error bodies appear in the failure reason.
- [ ] The QA report in `docs/qa-report.md` marks BUG-002 as fixed.

## Out of scope

- Changing `MOCK_REPORT` defaults or the mock path (tracked as BUG-001).
- Artifacts column behavior (BUG-003).
- Retry policy changes.

## Validation

```powershell
cd project-jira-automation
npm run typecheck
npm run test:unit
npm run lint
```

Then start the stack, run one failing mock run on the default config, and confirm the reason appears in the run list.

## Labels

`bug`, `frontend`, `backend`, `good first issue`

## Related

- QA report: `docs/qa-report.md` (BUG-002)
