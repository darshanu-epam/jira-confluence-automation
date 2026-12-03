# QA Report: Jira/Confluence L3 Support Reporting

**Date:** 2026-12-03
**Environment:** Windows, Docker Desktop, Google Chrome 158, Chrome DevTools MCP
**Application URL:** http://127.0.0.1:5173/ (frontend), http://127.0.0.1:3000 (backend)
**Stack:** `docker compose -f docker-compose.yml -f docker-compose.demo.yml --profile demo`

## Summary

| Area | Result |
|------|--------|
| Stack startup | Pass (after starting Docker Desktop) |
| Page navigation | Pass (6 of 6 pages load) |
| Main user flow (Generate report, mock) | Fail on default stack, Pass on demo profile |
| Browser console | Pass (no errors or warnings on home page) |

## Pages visited

| Page | Route | Result | Notes |
|------|-------|--------|-------|
| Report home | `/` | Loads | Lists report runs with Period, Source, Status, Warnings, Artifacts |
| Generate report | `/generate` | Loads | Form with source radio group, date field, submit button |
| Review | `/review` | Loads | Placeholder: "This section is not implemented yet." |
| Commentary | `/commentary` | Loads | Placeholder: "This section is not implemented yet." |
| Artifacts | `/artifacts` | Loads | Placeholder: "This section is not implemented yet." |
| Configuration | `/configuration` | Loads | Placeholder: "This section is not implemented yet." |

## Elements tested

**Navigation (all pages):** Report home, Generate report, Review, Commentary, Artifacts, Configuration links; "Skip to main content" link.

**Report home:** Runs table (5 rows before the test run, 7 after).

**Generate report form:**
- Source radio group: "Mock data" (default, checked), "Live Jira and Confluence".
- "Reporting as of" text field (optional, ISO 8601). Left blank during the test.
- "Generate report" button. Submitted once on the default stack and once on the demo profile.

## Test case: Generate report (mock source)

| Step | Default stack (`MOCK_REPORT=0`) | Demo profile (`MOCK_REPORT=1`) |
|------|-------------------------------|------------------------------|
| Submit with Mock data, date blank | Run queued, then **Failed: no usable report was produced** | Run queued, then **Succeeded: "Report generated."** |
| Database: `durable_jobs.last_failure_code` | `JIRA_CREDENTIALS_MISSING` | n/a |
| Database: `report_runs.status` | `failed` | `succeeded`, 0 warnings, 2 artifacts |

## Bugs found

### BUG-001: Mock report fails on the default stack (High)

- **Symptom:** Mock data runs fail with "Failed: no usable report was produced".
- **Root cause:** [docker-compose.yml](C:/workspace/hello-genai/project-jira-automation/docker-compose.yml) sets `MOCK_REPORT=0` for the worker. The worker then runs the live Jira path, which has no credentials, and the job fails with `JIRA_CREDENTIALS_MISSING`.
- **Workaround:** Start the demo profile, which sets `MOCK_REPORT=1` and adds `mock-jira`.
- **Status:** Open. No change has been made to the default config.

### BUG-002: Failure reason is not shown in the UI (Medium)

- **Symptom:** Every failed run shows the same message, whatever the cause.
- **Root cause:** [RunStatusLabel.tsx](C:/workspace/hello-genai/project-jira-automation/apps/frontend/src/features/report/RunStatusLabel.tsx) maps `failed` to a fixed string. The real code (for example `JIRA_CREDENTIALS_MISSING`) is stored in `durable_jobs.last_failure_code` and is not returned to the UI.
- **Status:** Open.

### BUG-003: Artifacts column shows "Not available yet" after a successful run (Low, to verify)

- **Symptom:** The new succeeded run shows "Not available yet" in the Artifacts column, though the database has 2 artifacts.
- **Status:** Open. Needs a check of the artifacts query in the frontend and backend.

## Fixes applied

- **Docker Desktop:** Started Docker Desktop, because the engine was not running.
- **Demo stack:** Started the stack with the demo profile overrides, which fixes the mock run for the current session.
- **Repository files:** None changed for this QA run. The earlier `--executablePath` change in `.vscode/mcp.json` was committed as `4e2be3a`.
- **VS Code setting:** `chat.mcp.autostart` changed from `never` to `always` in the user `settings.json`.

## Browser console

- **Home page:** No errors, warnings, or issues.
- **Other pages:** Not checked individually. Console messages are kept only for the last three navigations.

## Current status

- The app runs on the demo profile. The main flow passes there.
- The default stack fails mock runs (BUG-001). Demo overrides are not applied.
- Four placeholder pages are not implemented, as stated on the pages.
- Frontend unit tests were not run in this session.

## Recommendations

1. Make the mock path work by default, or document the demo profile as required for mock runs (BUG-001).
2. Show the failure code in the run list (BUG-002).
3. Verify the artifacts column for succeeded runs (BUG-003).
4. Check the console on the remaining pages with a fresh navigation.
