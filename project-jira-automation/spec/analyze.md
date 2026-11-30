# Task Analysis

**Reviewed:** 2026-11-30
**Inputs:** [tasks.md](./tasks.md), [plan.md](./plan.md),
[specification.md](./specification.md), [clarify.md](./clarify.md),
[constitution.md](./constitution.md), and [project_spec.md](./project_spec.md)

## Summary

The task list contains **45 individual tasks** across pre-phase readiness, the
four implementation phases, and the deferred Outlook follow-on. Every task has
a dependency declaration and acceptance criteria. The major risks are not
missing core feature areas; they are unresolved differences between the
clarification answers and the still-draft source documents, the security
meaning of “current Windows manager,” and the lack of several named design and
operational artifacts.

Complexity is relative to implementation/integration effort, not a calendar
estimate:

- **Low:** bounded work in one area with few external dependencies.
- **Medium:** several components or a defined integration, with limited
  uncertainty.
- **High:** cross-cutting state/data/security work, difficult business rules,
  external-system behavior, or release-critical operational risk.

## Task-by-Task Assessment

| Task | Complexity | Dependencies | Main risks |
|---|---|---|---|
| PRE-01 | Medium | — | Source documents remain inconsistent if answers are copied without resolving the Outlook and configuration scope conflicts. |
| PRE-02 | High | PRE-01 | Loopback and same-origin protections do not prove which Windows account is calling the API; secret/configuration boundary needs owner approval. |
| PRE-03 | High | PRE-01 | Jira fields, workflow transitions, SLA pauses, and RAG rules are not yet confirmed against real project data. |
| PRE-04 | High | PRE-01, PRE-02 | Retry, idempotency, catch-up, and retention choices affect correctness and data loss; “industry standard” is not a measurable policy by itself. |
| PRE-05 | Medium | PRE-02, PRE-03, PRE-04 | Fixtures may fail to represent production edge cases; expected results or performance environment may be unavailable. |
| BE-01 | Medium | PRE-05 | Pinned runtime/tool versions and package layout must be compatible; repository currently has placeholder structure rather than configured workspaces. |
| BE-02 | Medium | BE-01 | Compose networking, persistent volumes, readiness, and loopback binding can differ between Windows host and Linux containers. |
| BE-03 | High | BE-01, BE-02 | Migration tooling, existing development data, transaction boundaries, and recoverability are not selected or specified. |
| BE-04 | High | BE-03, PRE-02, PRE-04 | Schema may be built before review/workload/configuration requirements are aligned; uniqueness and retention constraints need careful design. |
| BE-05 | Medium | BE-01 | Route skeleton may encode incomplete API semantics; no concrete OpenAPI/schema artifact or versioning policy is named. |
| BE-06 | High | BE-02, BE-05 | Local-only networking and CSRF controls may be mistaken for Windows-user authentication or authorization. |
| FE-01 | Medium | BE-01, BE-02 | Dependency versions and build setup need to match the pinned stack and monorepo boundaries. |
| FE-02 | Medium | FE-01 | Route shells can drift from the final workflow; placeholder states could accidentally resemble valid empty data. |
| FE-03 | Medium | FE-01, BE-05, BE-06 | Shared request/response types may diverge from backend validation and error behavior. |
| FE-04 | Low | FE-02 | “Accessibility smoke check” lacks a named standard, tool, or measurable conformance target. |
| F1-01 | High | BE-04, BE-05, PRE-02 | Database-as-source-of-truth conflicts with current YAML source-of-truth language; local admin process, audit, and secret references are underspecified. |
| F1-02 | High | F1-01 | Asynchronous run state, retries, idempotency, and `incomplete` outcomes can produce duplicate or misleading runs if transitions are not atomic. |
| F1-03 | Medium | F1-02, FE-03 | UI polling/progress behavior and `asOf` validation are not fully defined by the API contract. |
| F2-01 | High | F1-03, PRE-03 | Jira API pagination/rate limits/changelog completeness, permissions, and custom-field mappings can invalidate metrics. |
| F2-02 | High | F2-01 | Inclusive timestamp boundaries, reopened counting, historical backlog reconstruction, and missing changelogs are correctness-sensitive. |
| F2-03 | High | F2-02, PRE-03 | SLA target changes, business calendars, paused intervals, and response proxy require explicit approved examples; errors can affect reported compliance. |
| F2-04 | Medium | F2-01 | “All data” for Problem/Service Requests and exact status/date rules are not fully enumerated in the source specification. |
| F2-05 | Medium | F2-02, F2-03, F2-04, BE-05 | Metrics payload may expose issue-level details; schema compatibility and privacy filtering need enforcement at every response path. |
| F3-01 | High | F2-05 | Sprint membership history, board type, story-point field, re-estimation, and missing sprint history can change reported progress/velocity. |
| F4-01 | High | F3-01 | Confluence storage format/table markup and API response shape may differ from fixtures; invalid RAID rows must not be silently skipped. |
| F4-02 | High | F4-01, F3-01 | “Inclusive boundaries” can overlap unless intervals are explicitly disjoint; unavailable data needs a defined effect on overall RAG. |
| F5-01 | High | F4-02, F2-04 | Report sections and narratives can omit metrics or state unsupported conclusions; workload and allowed issue details need strict separation. |
| F5-02 | High | F5-01 | PowerPoint rendering/layout library, visual regression, charts, and slide completeness are substantial cross-platform risks. |
| F5-03 | Medium | F5-01 | HTML escaping, output consistency, and undefined recipient-facing content can produce unsafe or inaccurate summaries. |
| F5-04 | High | F5-01, F5-02, F5-03, BE-04 | Atomic file/database coordination, partial-artifact policy, and private breach details in metrics JSON need explicit handling. |
| F5-05 | High | F5-01, F5-04 | Review/approval state and commentary history are absent from the current data model/API; edits can leave stale artifacts or approvals. |
| F5-06 | High | F5-02, F5-03, F5-04, F5-05, FE-03 | Review UI has many states; specification lacks explicit review/approval routes and artifact-staleness interactions. |
| F6-01 | High | F5-06 | Per-person workload is sensitive; retention, assignee changes, period attribution, and the meaning of “throughput” are not finalized. |
| F6-02 | High | F6-01 | “Manager-only” access is not technically enforced by loopback alone; workload response shape and period semantics need stronger definition. |
| F7-01 | High | F6-02, F1-02 | Queue leases, crash recovery, retries, and concurrent runs require robust locking and idempotent side effects. |
| F7-02 | High | F7-01, BE-02 | Windows Task Scheduler, Docker startup, laptop sleep/catch-up, environment variables, and safe host logging require real Windows validation. |
| TEST-01 | High | BE-01, BE-02, BE-03, BE-04, BE-05, BE-06, FE-01, FE-02, FE-03, FE-04, F1-01, F1-02, F1-03, F2-01, F2-02, F2-03, F2-04, F2-05, F3-01, F4-01, F4-02, F5-01, F5-02, F5-03, F5-04, F5-05, F5-06, F6-01, F6-02, F7-01, F7-02 | Large end-to-end scope may hide failures behind mock-only checks; it does not explicitly require testing on the target Windows/Docker environment. |
| TEST-02 | High | TEST-01, PRE-03, PRE-05 | Historical data access and manual ground truth require authorization; no tolerance/rounding threshold is specified in the current specification. |
| TEST-03 | High | TEST-01, F5-02, F5-03, F5-04, F6-01, F6-02 | A source scan alone may miss sensitive data in logs, database backups, downloads, or error responses; threat model is incomplete. |
| TEST-04 | Medium | TEST-01, PRE-05 | Five-minute target is not reproducible until target hardware, data volume, and upstream-wait measurement are fixed. |
| TEST-05 | High | TEST-01, F1-01, F1-02, F5-04, F6-01, F7-01 | Backup encryption/key recovery, artifact/database consistency, and retention deletion across related rows/files are not assigned to a named design artifact. |
| TEST-06 | Medium | TEST-01 | Accessibility and operational-documentation acceptance is qualitative; documentation owner and required formats are unspecified. |
| TEST-07 | Medium | TEST-02, TEST-03, TEST-04, TEST-05, TEST-06 | Release readiness is gated on evidence, but an owner/sign-off record and handling of accepted risks are not defined. |
| OUT-01 | High | TEST-07 plus renewed scope approval | Bridge authentication, recipient policy, and host/container attachment transfer are unresolved by explicit user choice. |
| OUT-02 | High | OUT-01 | Outlook COM behavior, duplicate draft recovery, profile selection, and “draft only” enforcement require a real Windows test profile. |

## Cross-Document Gaps and Contradictions

### High priority — reconcile before implementation

1. **The clarification answers have not been propagated into the baseline.**
   `PRE-01` is appropriately a gate, but the current
   [specification.md](./specification.md) still says configuration is external
   to PostgreSQL, workload persistence is unresolved, commentary has no history,
   `incomplete` is absent from the run enum, and review/approval state is not
   modeled. Its Needs Clarification section also still asks questions answered
   in [clarify.md](./clarify.md). Do not treat those requirements as already
   implemented or unambiguous.

2. **Outlook scope conflicts with the feature baseline.**
   [specification.md](./specification.md) still includes User Story 3, FR-013,
   the Outlook endpoints/UI screen, and SC-003/SC-004. The plan/tasks defer
   production Outlook integration and disable the action. Clarify whether “Out
   of scope for now” applies only to bridge setup details or to the whole
   Outlook-draft feature. If the feature is deferred, explicitly mark its
   requirements as deferred and revise release acceptance; otherwise O1 must be
   a required release milestone, not a follow-on.

3. **Configuration and credential scope is not fully resolved.**
   The answer says all configuration values are stored in PostgreSQL and
   PostgreSQL is the source of truth. The constitution and current specification
   keep credentials outside the database; the plan/tasks preserve that safer
   boundary. Record explicitly whether “all configuration” means all
   non-secret application settings or also credentials. Also distinguish
   locally editable configuration/notes from report commentary, which the
   specification makes editable in the web UI.

4. **The single-user security model is a deployment assumption, not yet
   authorization.**
   The answer identifies the current Windows manager account, but the plan/tasks
   chiefly enforce loopback binding and same-origin protections. Those do not
   identify the Windows caller or prevent another local account/process from
   accessing the service. Document the host threat model and decide whether
   Windows account authentication/ACLs are required before workload or
   commentary data is exposed.

5. **Current data model and API contracts do not match the planned workflow.**
   The specification lacks:
   - a run `incomplete` state and a precise rule for when a run is incomplete
     versus failed;
   - review/approval state, actor/timestamps, and endpoints for **Mark
     reviewed** and **Approve**;
   - append-only commentary revision records and API access to revision history;
   - configuration revision/administration entities and explicit DB source of
     truth;
   - a persisted workload snapshot model and retention policy; and
   - a required-data/optional-data/artifact-failure matrix defining when partial
     artifacts remain downloadable.

6. **Compose worker requirement still conflicts with the constitution.**
   The task plan includes a worker service, but
   [constitution.md](./constitution.md) describes Compose services as frontend,
   backend, and PostgreSQL in its Reproducible Local Environment principle.
   Update the constitution in PRE-01 to include the worker and document the
   host-side Task Scheduler trigger.

### Medium priority — resolve before the affected feature

7. **Feature ordering delays a P2 capability behind a P3 capability.**
   The task list makes F7 scheduling depend on F6 workload, although scheduling
   is P2 in the specification and workload is P3. Unless there is a concrete
   technical dependency, move scheduling ahead of workload or document why the
   lower-priority feature is a prerequisite.

8. **Phase sequencing is not fully enforced by task dependencies.**
   The plan says Phase 2 follows Phase 1 and Phase 3 follows Phase 2, but
   `FE-01` depends only on BE-01/BE-02, and `F1-01` does not depend on FE-04 or
   an explicit Phase 2 gate. Add gate tasks/dependencies or state that these
   overlaps are intentional.

9. **Some approved “industry standard” rules are still recommendations.**
   The plan selects a response proxy, prospective priority changes, SLA pause
   behavior, catch-up policy, RAG boundaries, and retention starting values.
   The answers delegate these decisions to industry practice, but the source
   specification still contains open questions. Make the choices explicit,
   obtain owner approval where needed, and add boundary examples. In particular,
   “RAG boundaries are inclusive” needs a disjoint rule at exactly -10 and -20.

10. **Workload is not fully defined as a metric.**
    Tasks choose assignee, open/assigned counts, completed counts, and points,
    but do not define the period/status rules, assignee-attribution policy,
    throughput formula, or treatment of unassigned/reassigned work. Persisting
    names and throughput also requires a documented privacy/retention decision.

11. **Connectivity/configuration screen has no complete implementation task.**
    FE-02 builds only the route shell. BE-05 creates endpoint scaffolding, but
    there is no feature task for the specification's
    `GET /api/v1/system/status` behavior or the UI that displays configuration
    validity and Jira/Confluence/PostgreSQL readiness. Add a task or explicitly
    defer that screen's functional requirements.

12. **Metric and release acceptance remain qualitative in places.**
    SC-001 lacks a tolerance/rounding rule and named reviewer; SC-002 needs a
    fixed hardware/data profile; SC-003 is still tied to deferred Outlook; and
    SC-009/SC-010 need testable state/access-control behavior. Task acceptance
    criteria inherit these gaps until PRE-03/PRE-05 and spec updates close them.

13. **Traceability and CI are asserted but not delivered as named artifacts.**
    Tasks say evidence is linked and quality commands pass, but do not define a
    requirements-to-test matrix location or a CI workflow that runs those
    checks. TEST-07 should consume a reproducible evidence package, not only a
    narrative sign-off.

## Missing or Unnamed Artifacts

The following artifacts would make implementation and review more reproducible.
Some are implied by tasks but do not have a named owner/path or explicit
acceptance condition.

| Artifact | Why it is needed | Suggested task/output |
|---|---|---|
| Decision/ADR set | Records config source of truth, secret boundary, single-user threat model, worker/scheduler, catch-up, retention, and Outlook scope decisions | PRE-01–PRE-04; store reviewed ADRs under `spec/decisions/` or an agreed equivalent |
| Updated product specification and constitution | Makes `clarify.md` answers authoritative and removes contradictory open questions | PRE-01 |
| API contract artifact | Gives frontend/backend a single source for request/response schemas, errors, pagination, review transitions, and workload | BE-05; add a maintained OpenAPI document or equivalent schema bundle |
| Database ERD and migration inventory | Shows configuration revisions, runs, review state, commentary revisions, artifacts, workload, and jobs with retention relationships | BE-04/F1-01; include schema diagram and migration index |
| Run/review state-transition table | Defines allowed state changes and behavior after commentary/config edits, partial data, and artifact failure | PRE-02/F1-02/F5-05 |
| Source-field and metric rulebook | Captures Jira/Confluence field mappings, queries, timezone examples, SLA/sprint/RAG formulas, and expected values | PRE-03; link each rule to golden fixtures |
| Sanitized fixture and expected-results pack | Supports repeatable accuracy, parser, and edge-case tests without live credentials | PRE-05; identify fixture version and expected-result owner |
| Data-flow/privacy/retention matrix | Identifies fields in DB, API, logs, workload, artifacts, backups, and deletion process | PRE-02/PRE-04; include workload and permitted issue details |
| Configuration bootstrap/admin runbook | PostgreSQL is the source of truth but configuration is not editable in the web UI | F1-01; define initial seed, validation, update, rollback, and secret references |
| Windows Task Scheduler runbook and launcher evidence | Makes host/container startup, environment, missed-trigger, and failure recovery repeatable | F7-02/TEST-06 |
| Backup encryption and recovery procedure | Plan proposes encrypted backups, but no key custody/restore verification artifact is specified | PRE-04/TEST-05 |
| Requirements-to-test traceability matrix | Supports the stated completion rule and release evidence requirement | TEST-07; map each FR/SC to task, test, and result |
| CI/release workflow | Ensures clean install, type checks, lint, unit/integration tests, and migration checks run consistently | BE-01/TEST-07; add workflow configuration and documented command set |

## Recommended Actions

1. Close PRE-01 through PRE-05 before implementation; update
   `specification.md` and `constitution.md` rather than relying on answers
   embedded in `clarify.md`.
2. Decide whether Outlook is out of scope entirely or only its bridge details;
   align User Story 3, FR-013, SC-003/SC-004, UI/API routes, plan, and tasks.
3. Resolve the Windows-account security model and the precise meaning of
   “configuration values in PostgreSQL,” preserving the constitution's secret
   handling unless formally amended.
4. Add the missing schemas/states/endpoints for incomplete runs, review and
   approval, commentary history, configuration revisions, workload persistence,
   and source availability.
5. Reorder the P2 scheduled workflow before P3 workload unless a dependency is
   documented; add explicit phase-gate dependencies.
6. Add the missing API/ERD/decision/fixture/privacy/operations/traceability
   artifacts and assign owners.
7. Split the largest high-complexity tasks (Jira client vs normalization,
   incident vs SLA calculations, report model vs renderers, review API vs UI,
   queue worker vs Task Scheduler launcher) into independently reviewable
   implementation units if they will be delivered by separate contributors.

No source specification or task was changed as part of this analysis.

## Scope Reduction Addendum (2026-11-30)

This analysis predates the prototype scope reduction. Its assessments of OUT OF SCOPE
(prototype) tasks (FE-02 through FE-04, F2-05, F4-01, F4-02, F5-03 through F5-06,
F6-01, F6-02, F7-02, TEST-02 through TEST-07, OUT-01, OUT-02) no longer apply. The
remaining prototype set is 18 tasks, listed in [tasks.md](./tasks.md).
