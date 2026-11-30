# Specification Review and Clarifications

**Review date:** 2026-11-30
**Status:** Review findings; no product decisions are assumed
**Reviewed:** [constitution.md](./constitution.md),
[specification.md](./specification.md), and referenced
[project_spec.md](./project_spec.md)

## Executive Assessment

The specification has a solid product goal, prioritized user journeys, broad
functional requirements, UI screen inventory, API route inventory, and logical
persistence model. It is not yet implementation-ready. Important decisions
remain around authorization and the review gate, private workload delivery,
configuration persistence, Outlook and scheduling integration, data retention,
and several business-metric definitions.

Resolve the **P1 decisions** below before implementation tasks are finalized.
The detailed SQL types, endpoint schemas, and technology-specific mechanics can
then be completed in the Spec Kit plan.

## Contradictions and Internal Inconsistencies

| ID | Priority | References | Finding |
|---|---|---|---|
| C-01 | P1 | `specification.md` — Persisted Data Model; `project_spec.md` — Architecture and Configuration | The specification says configuration remains outside PostgreSQL, but also persists a non-secret effective configuration snapshot per run. The project spec says PostgreSQL persists application configuration while YAML contains mappings and targets. Clarify the authoritative editable source and exactly which configuration values are stored in the database, captured per run, or kept in files. |
Answer: All the configuration values need to be stored in the database, please consider a provision for this

| C-02 | P1 | `specification.md` — User Story 8, UI Screens, API Contract; `project_spec.md` — Architecture and Privacy | The project spec describes `workload` as a separate private command with output saved locally. The new specification adds a UI screen and `GET /api/v1/workload`. Decide whether v1 provides a CLI/worker command, a web/API view, or both; define where the result is stored and how it is protected. |
Answer: Please consider web/API view as priority. Please keep specification.md as baseline reference.

| C-03 | P1 | `constitution.md` — Folder Structure Conventions and Reproducible Local Environment | The folder/service description includes a worker service, but the Reproducible Local Environment principle says Compose defines only frontend, backend, and PostgreSQL services. Explicitly include the worker or document why it runs outside Compose. |
Answer: please document it why it runs outside, if it fits in the best practice OR otherwise explicitely include the worker

| C-04 | P1 | `specification.md` — Edge Cases and Persisted Data Model | A report with valid metrics but failed artifact rendering is described as “failed or incomplete,” while the persisted status enum only allows `queued`, `running`, `succeeded`, and `failed`. Choose one status model and define whether partial artifacts remain downloadable. |
Answer: please add enum "incomplete"

| C-05 | P1 | `constitution.md` — Human Approval and Secure Interfaces; `specification.md` — API Contract and Outlook Draft | The manager must review before draft creation, but the API/data model defines no review state, reviewed timestamp, or authorization check that prevents draft creation for an unreviewed run. Define the review gate and whether edits invalidate the reviewed state. |
Answer: Please consider adding a status flag with values "reviewed", "approved" and in addition if needed to keep the review gate. Please have a provision for manager review and approval

| C-06 | P1 | `constitution.md` — Privacy and Least-Privilege; `specification.md` — API Contract and Needs Clarification | The workload route and draft action are manager-only, but the application is local-only and the authentication mechanism is unresolved. A local address alone does not establish who is authorized. Define the user identity/session, authorization behavior, and whether workload/draft actions require re-authentication. |
Answer: Out Of scope as of now, please make current user as default reviewer and approver

| C-07 | P2 | `specification.md` — Commentary Editor, API Contract, and Persisted Data Model | Commentary is mutable per run, while regeneration creates a new run. The spec does not say whether edits invalidate existing artifacts, whether the new run copies the latest commentary, or whether commentary edit history must be retained. Define the lifecycle and version relationship. |
Anser: commentary history needs to be retained, please consider accordingly

| C-08 | P2 | `specification.md` — API Contract and Data Model | The `report_metrics` record is called an aggregate payload but also permits ticket keys and summaries for breaches/blockers. Clarify that these narrowly allowed identifiers are the only issue-level details retained or returned, and whether they appear in the metrics artifact/API as well as stakeholder documents. |
Answer: These will appear in the metrics artifact/API as well

## P1 Decisions Needed Before Implementation

1. **Authentication and authorization**
   - Is the application restricted to the Windows manager account, or can other
     local/network users access it?
   - What authenticates the manager, and which actions require authorization:
     report access, workload, commentary edits, artifact downloads, and draft
     creation?
   - Which API protections are required for a local web app (for example,
     origin/CSRF checks and listener/network restrictions)?
Answer: Window Manager account only

2. **Review and delivery state**
   - What constitutes a reviewed report: viewing it, an explicit **Mark
     reviewed** action, or a separate approval step?
   - Must the manager review every generated version before creating a draft?
   - Do commentary edits or regeneration clear review status?
   - Should draft creation be idempotent for a report version, or can the manager
     intentionally create multiple drafts? How are duplicate attempts shown?
Answer: Mark reviewed action

3. **Private workload scope**
   - Is workload delivered through the existing private command, the web UI/API,
     or both?
   - Which metrics, period, and source fields are included, and are issue keys
     visible in the private result?
   - Is workload output persisted, and where? If it is only a local file, what
     access controls and deletion/retention rules apply?
Answer:delivered through web UI/API. Please chose relevant/key fields to be included in the report. Workload out is to be persisted in DB, please make a provision in DB model accordingly.

4. **Configuration and secrets**
   - Is YAML the source of truth, is PostgreSQL the source of truth, or is YAML
     imported into PostgreSQL?
   - Which non-secret settings are stored as per-run snapshots, and is the full
     effective configuration stored or only a version/hash?
   - Are recipients and manager notes editable in the UI or only through local
     files/configuration?
   - Confirm token scopes, rotation, and the required Jira/Confluence service
     account permissions.
Answer: PostgreSQL is source of truth. Notes are editable inly through local.

5. **Outlook bridge**
   - How does the Linux-containerized backend reach the Windows-hosted bridge:
     protocol, host address, port, authentication, and allowed network scope?
   - Which Outlook profile and configured recipients are used? Are recipient
     overrides allowed, and what confirmation is required?
   - What bridge response identifies a created draft? Is an external draft ID
     stored, and what happens if the bridge creates a draft but its response is
     lost?
   - Confirm the supported Outlook/Windows environment and how attachment paths
     are shared between the container and host without exposing arbitrary files.
Answer: Out of scope for now

6. **Scheduling and worker operation**
   - Does Task Scheduler start the worker container, invoke a one-shot Compose
     command, or call a host process?
   - What must be running at the scheduled time, and how is Docker/Compose
     startup, readiness, shutdown, and recovery handled?
   - What exactly is the catch-up rule after a missed schedule: run once at next
     startup, run for each missed period, or skip stale periods?
   - How are concurrent manual and scheduled runs prevented from duplicating
     work or overwriting dated output?
Answer: Please implement industry standard practices to address these gaps

7. **Data lifecycle**
   - How long are report runs, metrics/provenance, commentary, artifacts, and
     draft-attempt records retained?
   - How are deletion, backups, restore, and secure removal of private workload
     output handled?
   - May a report run retain breach/blocker keys and summaries in PostgreSQL and
     metrics JSON, or should those details be stored only in generated
     stakeholder artifacts?
Answer: Please implement industry standard practices to address these gaps
Follow-up owner approval (2026-11-30): Approve 12 months for report data and
artifacts, 90 days for workload snapshots, and 30 days for encrypted backups.

## Business Rules and Metric Ambiguities

1. **Reporting-window boundaries** (`project_spec.md` §5):
   - Are windows half-open (`start <= timestamp < end`) or inclusive at both
     boundaries? Define behavior for events exactly at Monday 00:00, Friday
     18:00, and the run-time clip.
   - Is `asOf` interpreted as an IST wall-clock time or an offset-bearing instant?
     May it be outside the current reporting week or in the future?
   - Define the reporting-week date/label when a run is delayed or catches up.
Answer: inclusive at both boundaries

2. **Incident classification and response** (`project_spec.md` §§4.1, 4.4, 5.1):
   - Identify the exact production-Bug field/value or label, and whether it also
     applies to Incident issue types.
   - Define which Jira status transition counts as first response/first
     acknowledgement. The current “first status change” rule may count a
     transition that is not an actual response.
   - When an issue changes priority during a reporting period, which priority
     selects the SLA target and priority bucket: at creation, at the relevant
     transition, at resolution, or at window end?
   - Does “reopened” count distinct issues or each transition back to active
     status? How are multiple reopenings handled in totals and trend values?
   - Confirm category and L2-escalation fields, or explicitly exclude those
     optional metrics from v1.
Answer: Answer: Please implement industry standard practices to address these gaps

3. **SLA calculation** (`project_spec.md` §§5.2–5.3):
   - Confirm whether Waiting for customer pauses response SLA, resolution SLA,
     or both, and how multiple pause intervals are computed.
   - Confirm whether business-hour clocks exclude public holidays and which
     holiday calendar applies.
   - Define whether response time is measured only to the first qualifying
     transition and how no-transition incidents move from pending to breached.
   - Clarify the compliance denominator, especially pending cases, open cases
     not yet overdue, zero applicable cases, and cases whose priority changes.
   - Confirm the 80% “at risk” threshold's rounding and boundary behavior.
Answer: Please implement industry standard practices to address these gaps

4. **Sprint metrics** (`project_spec.md` §5.4):
   - Define how scope added is calculated when issues are created after sprint
     start versus added later, removed, re-estimated, or moved between sprints.
   - Define velocity when one or more of the last three closed sprints lack
     story points or are incomplete.
   - Specify the expected-progress formula, rounding, pace calculation, and
     treatment of an active sprint with zero duration or an unset end date.
Answer: Please implement industry standard practices to address these gaps

5. **RAG thresholds** (`project_spec.md` §5.5):
   - Confirm inclusive/exclusive boundaries for 95%, 90%, and sprint deviations
     at exactly -10 and -20 points.
   - Define whether sprint pace compares completion percentage or points to
     expected completion and how positive deviation is classified.
   - RAID exposure refers to open High risks/issues in one place and to one or
     more high-severity risks/issues elsewhere. Confirm which types/statuses are
     counted and the exact boundary rule.
   - Define how missing area data affects overall RAG: excluded, unknown, or
     treated as a warning/failed report.
Answer: boundaries are inclusive

6. **Problem and Service Request reporting** (`project_spec.md` §4.1 and §6):
   - Specify where their reported/fixed/closed/open counts appear in the deck and
     email, and whether they participate in trends or RAG.
   - Define the source statuses/date windows used for their counts.
Answer: Yes, all data should appear in deck

## API Contract Gaps

- The route table is a useful inventory, but response examples are partial and
  do not define field-level schemas, required/optional fields, numeric units,
  enums, or validation limits. Add typed request/response schemas (or an
  equivalent contract) during planning.
- Define HTTP status codes and error behavior for not-found, conflict, invalid
  state, integration unavailable, timeout, and unexpected server errors. The
  error body example alone does not specify these semantics.
- `POST /report-runs` returns `202 Accepted`, but the polling cadence, progress
  representation, terminal states, retry behavior, and maximum run duration are
  unspecified.
- Define pagination defaults/maximums, stable ordering, and supported filters
  for run history.
- Define request idempotency for run creation, regeneration, commentary updates,
  and Outlook draft creation. Network retries must not accidentally create
  duplicate runs or drafts.
- Define how a saved commentary update is associated with a regenerated run,
  and whether commentary can be changed after an artifact or draft exists.
- `GET /api/v1/workload?period=` lacks a defined period format, response shape,
  authorization contract, and failure behavior.
- `GET /api/v1/system/status` reports integration/database status, but the
  permitted check behavior is unspecified. Define timeout and rate-limit
  behavior so status checks do not trigger expensive collection or expose
  sensitive details.
- Artifact content is streamed, not JSON. Specify content types, filename
  handling, size limits, download authorization, and whether partial/range
  downloads are supported.
- The client must not provide arbitrary JQL or paths, but the server-side query
  definitions, field selection, and provenance format remain unspecified.
- Define whether report creation is allowed when Confluence/RAID data is
  unavailable, or whether RAID is optional for a successful report.
Answer: Please implement industry standard practices to address these gaps

## UI and Workflow Gaps

- The specification lists screens but not the navigation or complete state
  transitions between generation, review, commentary save, regeneration,
  download, and draft creation.
- Define which sections are hidden, shown as unavailable, or block completion
  when a data source is missing. This should match the report-run status model.
- The draft confirmation screen shows recipient information, but configuration
  editing and recipient overrides are unresolved. Specify the source of truth
  and whether the manager must confirm the recipients each time.
- Define how users compare current and previous reports and how they identify
  stale artifacts after commentary changes.
- Define accessibility expectations (keyboard operation, focus order, screen
  reader labels, contrast) for the review and confirmation workflow.
- The private workload screen is described as manager-only, but no user
  identity, authorization, or access-denied UI behavior is specified.
Answer: Please implement industry standard practices to address these gaps

## Data Model and Operational Gaps

- `report_runs.status` has no `incomplete` state although the edge-case text uses
  that term; define the state machine, including whether report generation can
  succeed with optional data absent.
- `report_runs` has no explicit reviewed/approved state despite the required
  human review gate. Define the state and transitions before permitting draft
  creation.
- Commentary is stored as one row per run and updated in place, while the
  persistence rules refer to “commentary revisions.” Decide whether an audit
  history is required or only the latest value.
- The spec requires a non-secret config snapshot but does not state its
  contents, redaction rules, versioning, or relationship to YAML configuration.
- Define allowed values and lifecycle transitions for run, artifact, and draft
  attempt states; define uniqueness and deletion behavior for parent/run and
  artifact references.
- Define which warnings/errors are persisted and returned, and ensure their
  safe descriptions do not contain issue summaries, tokens, or other sensitive
  payloads.
- The app stores artifact metadata in PostgreSQL and content in local storage,
  but file naming, volume mount, atomic write, cleanup, backup, and restore
  behavior are unspecified.
- `report_metrics` is JSONB. Define schema version compatibility and how older
  runs remain readable after metrics fields change.
- A `report_config_snapshots` row is described as one-to-one with each run, but
  failed runs may occur before configuration validation. Clarify whether every
  run must have a snapshot and what is stored for invalid configuration.
- Define expected data volume and retention impact for audit provenance, run
  history, generated files, and repeated runs.
- The Outlook bridge may retain an external reference, but its sensitivity,
  lifecycle, and cleanup rules are undefined.
- Database migration rollback, backup/restore testing, and PostgreSQL
  availability/readiness behavior are delegated to the plan but should be
  acceptance-tested before production use.
Answer: Please implement industry standard practices to address these gaps

## Measurability and Testability Gaps

- **SC-001** does not define the comparison dataset, who signs off manual Jira
  results, acceptable rounding/tolerance, or how discrepancies are resolved.
- **SC-002** does not specify the hardware, data volume, percentile, or whether
  report rendering and PostgreSQL writes are included in the five-minute limit.
- **SC-003** says “correct” email and attachment without measurable checks for
  recipients, subject, body content, format, attachment name, or attachment
  integrity.
- **SC-006** does not identify required test suites or coverage/quality gates;
  clarify which tests must pass and what constitutes a release candidate.
- **SC-009** refers to loading, empty, unavailable, and failure states but does
  not define the required state behavior for each screen.
- **SC-010** requires access-control tests while the authentication method and
  roles are unresolved; settle the access model first.
- The independent test for Outlook draft creation requires a Windows Outlook
  integration environment. Define an automated mock/contract test and the
  separately authorized end-to-end validation procedure.
Answer: Please implement industry standard practices to address these gaps

## Recommended Resolution Order

1. Resolve authorization, review approval, workload delivery, configuration
   source of truth, Outlook bridge communication, scheduling, and retention.
2. Confirm reporting-window, response/SLA, priority-change, sprint-scope, and
   RAG calculation rules.
3. Finalize run/draft state machines and API idempotency/error semantics.
4. Define database snapshot, artifact, private-data, and retention behavior.
5. Turn the remaining API/UI and success-criteria items into a plan checklist
   before implementation begins.
Answer: Please implement industry standard practices to address these gaps

## Scope Decision (2026-11-30)

Answer: Reduce the remaining work to a working prototype of at most 18 tasks.
Outlook draft creation, email summary building, Task Scheduler scheduling, Confluence
RAID/RAG, and the private workload view are OUT OF SCOPE (prototype). The PowerPoint
deck and metrics JSON are the stakeholder outputs. The RAID section is shown as "Out
of scope for prototype", never as zero. See [tasks.md](./tasks.md) for the task set.
