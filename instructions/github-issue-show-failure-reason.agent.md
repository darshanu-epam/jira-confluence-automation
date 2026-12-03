- Source issue: `./docs/github-issue-show-failure-reason.md`. Read it fully before changing code.
- Goal: show the failure reason for failed report runs in the run list, instead of the generic "Failed: no usable report was produced" text.
- Work in `project-jira-automation/`. Do not change `MOCK_REPORT` defaults (BUG-001) or the artifacts column (BUG-003); both are out of scope.
- Backend: write the job's failure code to the run.
  + Edit `apps/backend/src/jobs/processor.ts`. In `processOnce`, when `recordFailure` returns `'failed'`, pass `code` to `setRunStatus` and set `report_runs.failure_code` in the same `UPDATE`.
  + Add an optional `failureCode` parameter to `setRunStatus`. Keep the `WHERE id = $1 AND status = $4` guard and `assertTransition`.
  + Do not write the code for `succeeded` or `incomplete` runs.
- Shared mapping: add one map from known codes to user-facing messages.
  + Known codes: `JIRA_CREDENTIALS_MISSING`, `JOB_UNEXPECTED`. Search `apps/` for other codes before finishing.
  + Put the map in `packages/shared` if both apps import it. Otherwise put it in `apps/frontend/src/features/report/`.
  + Unknown codes show the raw code.
- Frontend: show the reason in `apps/frontend/src/features/report/RunList.tsx`.
  + For `failed` runs with a non-null `failureCode`, render the mapped message next to `RunStatusLabel`.
  + Keep the text from `RunStatusLabel.tsx` unchanged.
  + Do not show a reason for `succeeded`, `incomplete`, `queued`, or `running` runs.
- Security: never put secrets, tokens, or raw Jira response bodies in `failure_code` or in the UI.
- Tests: extend existing files only; do not add new test files.
  + `apps/backend/src/jobs/jobs.test.ts`: a permanently failed job writes its code to the run. Confirm this test fails before the change.
  + `apps/frontend/src/features/report/report.test.tsx`: a failed run with `JIRA_CREDENTIALS_MISSING` shows the mapped message; an unknown code shows the raw code; a succeeded run shows no reason.
- Validate from `project-jira-automation/`:
  + `npm run typecheck`
  + `npm run lint`
  + `npm run test:unit`
  + `npm run format:check`
- Manual check: `docker compose up -d --build`, then run one mock report at `http://127.0.0.1:5173/generate` with the default config. The run list must show the reason.
- Update `docs/qa-report.md`: mark BUG-002 as fixed and record the commands run.
- Commit with a clear message and push the branch. Do not commit `.env` or local `.vscode/` changes unless asked.
- Hand off: list the changed files, the test results, and any code that was not handled.
