# Specification Checklist

Compares `spec/specification.md` with the current implementation. Each requirement is checked for
**implemented** (code exists) and **works** (verified by automated tests or a live run). Requirements
marked OUT OF SCOPE in the specification are not checked here. Incomplete or non-working requirements
are listed with a justification at the end.

Evidence: backend 161 tests and frontend 22 tests pass; metric tests check the spec's own worked
examples; persistence tests run against PostgreSQL 15.20.

## Working requirements

| ID | Requirement | Implemented | Works | Evidence |
|---|---|---|---|---|
| FR-002 | Collect Jira issue, changelog, board, sprint and sprint-issue data | Yes | Yes (mock) | `integrations/jira/client.ts`; `mock-jira/server.mjs`; live Jira not run (see justification J-1) |
| FR-003 | Mock-data generation without live credentials | Yes | Yes | `mock-jira/`; `runs/clean-flow.test.ts` |
| FR-004 | Incident counts, backlog, reopened, MTTA, MTTR using documented definitions | Yes | Yes | `metrics/incidents.test.ts` checks the spec worked example |
| FR-005 | Response and resolution SLA outcomes, compliance, at-risk, breaches | Yes | Yes | `metrics/sla.test.ts` checks the 3-hour pause example and 19 of 20 = 95% |
| FR-006 | Sprint planned, added, completed, remaining points, pace, velocity | Yes | Yes | `metrics/sprint.test.ts` checks the spec example and velocity 25 |
| FR-007 | Normalize issue types, priorities, statuses and transitions | Yes | Yes | `integrations/jira/jira.test.ts` (21 tests) |
| FR-011 | Separate execution and review status; mark reviewed and approve; commentary edits invalidate approval | Yes | Yes | `runs/clean-flow.test.ts` (review, approve, edit resets to pending review) |
| FR-012 | Preserve earlier runs when regenerating | Yes | Yes | `runs/run-snapshot.test.ts` (regeneration linked to parent, parent unchanged) |
| FR-020 | Distinguish zero, missing, invalid and unavailable; no fabricated values | Yes | Yes | Unavailable-versus-zero tests in `metrics/*.test.ts`; SLA with no cases is unavailable |
| FR-019 | Secrets from protected runtime settings, not responses, logs or config | Yes | Yes | `jira.test.ts` checks credentials never echo values; `.env.example` holds names only |
| FR-023 | PostgreSQL is source of truth; numbered configuration revisions; snapshot per run | Yes | Yes | `configuration-repository.test.ts`; `run-snapshot.test.ts` |
| FR-024 | Problem and Service Request counts, not incident SLA | Yes | Yes | `metrics/requests.test.ts` (never counts incidents) |
| SC-008 | Invalid or unavailable data always yields a visible warning or failure | Yes | Yes | Unavailable reasons in metrics; configuration failures are permanent job failures |
| SC-011 | Persistence tests: relationships, lineage, states, revisions, durable-job idempotency and recovery | Yes | Yes | `storage/*.test.ts`, `run-repository.test.ts`, `jobs/jobs.test.ts` (recovery) |
| SC-012 | Problem and Service Request metrics in specified locations, not SLA | Yes | Yes | `metrics/requests.test.ts` |

## Justifications for incomplete or non-working requirements

These items are not shown as working above. Each has a reason.

**J-1 (FR-002, live collection).** The Jira client and collection are built and verified against a local
mock Jira site. A live run against the configured Jira site has not been performed, because live
connectivity is not available for this work (recorded as the assumption in `tasks.md`).

**J-2 (FR-009, RAG status) — not working.** Area and overall RAG are not implemented. The thresholds
are stored in configuration and validated, but no code maps a metric to Red, Amber or Green, and the
metrics endpoint does not return RAG. Without this function no RAG basis can be exposed, so the
requirement fails. It is part of the RAID and RAG work tied to the out-of-scope RAID source (FR-008),
but the SLA and sprint RAG thresholds do not depend on RAID and could be built.

**J-3 (FR-022, manager session, CSRF and login rate limiting) — not working.** The exact-origin check
and JSON content-type and size limits are implemented. The manager session (`POST`, `GET`, `DELETE
/auth/session`), the CSRF token on state-changing requests, and the session login rate limit are not
built: the session routes return `NOT_IMPLEMENTED`. Without a session, the API cannot require a
manager login, so SC-010 for these protections also fails.

**J-4 (FR-021, UI screens) — incomplete.** Only Report home and Generate report are built. The
Review, Commentary, Artifacts and Configuration routes show a pending page. The backend endpoints for
review, commentary and artifacts exist (and are tested through the API), so this is a frontend gap.

**J-5 (FR-018 and SC-005, metric provenance exposed to users) — incomplete.** Provenance is written for
sprint metrics, but `GET /report-runs/{runId}/metrics` still reports unavailable until live source data
is collected, so the provenance is not visible to the manager through the API.

**J-6 (FR-015, stakeholder output privacy) — partly working.** The data model and breach rule are
enforced, but the stakeholder deck and email, which the privacy scan would check, are out of scope.
Only the metrics artifact exists, so the privacy scan cannot be run on the full output set.
