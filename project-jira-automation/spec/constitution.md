# Project Constitution

## Prototype Scope Note (2026-11-30)

For the prototype, the following are **OUT OF SCOPE**: Outlook draft creation and
the Windows Outlook bridge, email summary building, Task Scheduler scheduling, and
Confluence RAID retrieval/RAG and the private workload view. Principles below that
mention these items are retained as constraints for any later approved scope; they
do not require implementation in the prototype. The stakeholder outputs are the
PowerPoint deck and metrics JSON.

## Project Identity and Purpose

- **Project name:** Jira/Confluence L3 Support Reporting Web Application.
- **Purpose:** Generate accurate, reviewable weekly L3 support reports from Jira
  Cloud and Confluence, including incident/SLA metrics, sprint delivery and RAID
  information; provide a PowerPoint deck and email summary.
- **Primary user:** The L3 Support Project Manager, who configures and reviews
  report runs and edits commentary.
- **Initial deployment scope:** One local Windows manager operating a single
  application principal; multi-user account management, Windows-integrated
  authentication, and remote access are out of scope. The manager uses one
  locally provisioned application credential.
- **Report audience:** Executive leadership and client representatives. They
  receive the same stakeholder report and are not application users.
- **Delivery control:** The initial four-phase implementation generates
  reviewable report artifacts but defers Outlook draft creation. The application
  must never send stakeholder email automatically. If draft creation is
  approved in a later scope, the manager reviews and sends it manually.

All specifications, plans, tasks, implementation, and reviews must comply with
this constitution. The existing Python implementation is legacy/reference during
migration; new web features follow the stack and conventions below.

## Mandated Technology Stack

Use the following pinned baseline unless an approved specification amendment
changes it:

| Area | Required version |
|---|---|
| Frontend | React and React DOM 18.3.1 |
| Frontend build | Vite 8.4.0 with `@vitejs/plugin-react` 6.3.0 |
| Application language | TypeScript 7.0.2 with strict type checking |
| Runtime | Node.js 26.13.1 |
| Package manager | npm 11.20.0; commit lockfiles and use `npm ci` |
| HTTP backend | Express 5.3.0 |
| Database | PostgreSQL 15.20 using the `postgres:15.20` Docker image |
| Containers | Docker Desktop 4.100.1, Docker Engine 29.9.3, Docker Compose 5.7.1 |
| Desktop email integration | Windows-hosted Outlook COM bridge; do not run COM in Linux containers |

Pin dependencies in manifests and lockfiles. Review and test patch/security
updates before adoption; do not silently change a major or specified baseline
version. Keep the frontend, backend, worker, and shared contracts compatible
with the mandated Node.js and TypeScript versions.

## Folder Structure Conventions

Keep the web application within `project-jira-automation/`. New web code belongs
in the TypeScript monorepo below; do not extend the legacy Python package for new
web features.

```text
project-jira-automation/
  apps/
    frontend/
      src/
        api/                         # Backend API client
        components/                  # Reusable UI components
        features/
          report/
          incidents/
          sla/
          sprint/
          raid/
          workload/                  # Restricted manager-only view
    backend/
      src/
        routes/                      # Express HTTP routes/controllers
        integrations/
          jira/
          confluence/
        metrics/                     # Domain calculations
        reports/
          powerpoint/
          email/
        storage/                     # Database access/repositories
      migrations/                    # Versioned PostgreSQL migrations
    worker/
      src/                            # Scheduled/on-demand job entry points
    outlook-bridge/
      src/                            # Windows-hosted Outlook COM adapter
  packages/
    shared/
      src/                            # Shared API contracts and validation schemas
  config/                             # Sanitized bootstrap/examples; PostgreSQL owns active settings
  data/
    output/                           # Generated dated reports; git-ignored
  spec/
    constitution.md
    project_spec.md
  tests/
    web/
      integration/
      e2e/
  docker-compose.yml
  .env.example
  .gitignore
```

The Docker Compose application services are frontend, backend, worker, and
PostgreSQL. PostgreSQL is the source of truth for application and report
configuration; files under `config/` are sanitized bootstrap/examples, not the
active configuration store. The Outlook bridge, if approved for a later scope,
runs on the Windows host, not as a Linux container. Keep root-level manifests
and configuration limited to workspace-wide tooling; each app owns its
implementation and package manifest. Keep generated reports, local secrets,
and real customer data out of source control.

## Coding Standards

### Naming

- Use **PascalCase** for React component filenames and exported component names,
  for example `ReportSummary.tsx` and `ReportSummary`.
- Use **camelCase** for variables, functions, methods, and object properties.
  Custom React hooks begin with `use`, for example `useReportRuns`.
- Use **PascalCase** for TypeScript type aliases, interfaces, classes, and enums.
- Use **kebab-case** for non-component TypeScript filenames, feature directory
  names, and other directory names, for example `report-service.ts` and
  `apps/frontend/src/features/incident-metrics/`.
- Name tests `*.test.ts` or `*.test.tsx`; co-locate focused unit tests with the
  module or place integration/end-to-end tests under `tests/web/`.
- Use `UPPER_SNAKE_CASE` for true module-level constants only; do not use it as
  a general variable naming style.

### File Organization and Type Safety

- Use TypeScript for frontend, backend, worker, Outlook bridge, and shared code;
  enable strict type checking and avoid `any` unless a documented exception is
  necessary.
- Organize frontend code by feature in `apps/frontend/src/features/`; place
  shared visual components in `components/` and HTTP client code in `api/`.
- Keep Express route and HTTP concerns in `apps/backend/src/routes/`. Keep Jira
  and Confluence clients in `integrations/`, pure calculations in `metrics/`,
  document rendering in `reports/`, and database repositories in `storage/`.
- Keep versioned SQL migrations in `apps/backend/migrations/`. Never change an
  existing migration that may have been applied; add a new migration instead.
- Keep the worker focused on scheduling and orchestration. Reuse shared
  application/domain logic rather than copying calculations or integration code.
- Share transport contracts and validation schemas through
  `packages/shared/`; never import backend implementation details into the
  frontend.
- Validate inputs and external API payloads at boundaries. Use parameterized
  database queries, explicit error handling, and actionable error messages.
- Format and lint consistently; tests use the naming and locations above. Do not
  silently swallow errors or log secrets, tokens, or unnecessary Jira content.

## Core Principles

### 1. Specification-First, Traceable Delivery

- Every feature must have a reviewed specification with user needs, acceptance
  criteria, constraints, and relevant edge cases before implementation.
- Plans and tasks must trace back to the specification; tests must verify its
  acceptance criteria.
- Unresolved requirements must be recorded as questions or assumptions, not
  silently decided in code.

### 2. Mandated Web Stack and Clear Boundaries

- Use the exact versions in **Mandated Technology Stack**; version changes
  require a reviewed specification amendment.
- PostgreSQL runs as a Docker Compose service for application persistence.
- PostgreSQL is the source of truth for non-secret application and report
  configuration, including configuration revisions and effective per-run
  snapshots. Keep credentials and other secret values in protected backend
  runtime secret storage; never store them as plaintext database configuration.
- Keep presentation, HTTP/API handling, business rules, integrations, persistence,
  and report rendering in distinct modules with explicit interfaces.
- The frontend must access Jira and Confluence only through the backend; browser
  code must never contain service credentials.

### 3. Accurate, Explainable Reporting

- Metric definitions, reporting windows, priority/status mappings, and SLA targets
  must be explicit, configuration-driven where appropriate, and covered by tests.
- Calculations must use the specified IST reporting windows and business-hours
  rules; uncertain Jira fields or workflow assumptions must be configurable and
  surfaced for confirmation.
- Every reported figure must be traceable to its source query and calculation.
  Fail clearly when required source data is missing or invalid; never silently
  publish partial or misleading results.

### 4. Privacy and Least-Privilege Data Handling

- Jira and Confluence credentials must be stored outside source control, supplied
  through the backend runtime environment, and never logged or returned to the
  frontend.
- Stakeholder reports contain aggregates; ticket keys and summaries are limited
  to SLA breaches and blockers.
- Per-person workload data is persisted separately and exposed only through the
  manager-only web/API view. It must never be included in stakeholder decks,
  emails, or broadly accessible API responses.
- Persist only data needed for the documented workflow. Protect database access,
  report files, and backups; do not commit real customer or issue data.

### 5. Human Approval Before External Delivery

- Report generation creates reviewable report artifacts; no feature may send
  stakeholder email automatically.
- The initial four-phase scope requires explicit manager review and approval but
  defers Outlook draft creation. If draft creation is approved in a later
  scope, it may only create a draft for the manager to inspect and send manually.
- Outlook desktop COM automation must run in a Windows-hosted process, not in a
  Linux container. Any later bridge between the containerized app and Windows
  host must be authenticated and restricted to the local environment.

### 6. Secure, Validated Interfaces

- Validate and normalize all external inputs and all Jira, Confluence, and API
  responses at system boundaries.
- Use parameterized database queries and schema migrations; do not construct SQL
  from untrusted input.
- Apply authentication and authorization to private and state-changing routes,
  including workload data and report delivery actions.
- For the single-user local deployment, authenticate one `manager` application
  principal using a credential supplied through protected host runtime secrets;
  do not claim that this verifies the Windows account identity. Bind the web
  application to loopback, use same-origin requests, disable permissive CORS,
  and protect authenticated state-changing requests against CSRF.
- Expose only necessary service ports; keep PostgreSQL unavailable to the public
  network by default.

### 7. Resilient Integrations and Visible Failure

- Jira and Confluence clients must handle pagination, timeouts, rate limits, and
  transient server errors with bounded retries and backoff.
- Errors must identify the failed operation and a safe next step without exposing
  secrets or sensitive issue content.
- A failed collection, calculation, rendering, or persistence step must not be
  reported as a successful completed report.
- Report outputs must be dated and repeatable; a rerun must not silently overwrite
  a prior report.

### 8. Testable Changes and Quality Gates

- Unit-test metric calculations, time-window logic, business-hours handling,
  mappings, and edge cases.
- Test Jira/Confluence parsing and API behavior with sanitized fixtures and mocks;
  automated tests must not require live credentials or alter real Jira data.
- Test API validation, persistence, report generation, and frontend user flows at
  appropriate integration and end-to-end levels.
- Changes are complete only when relevant tests pass and acceptance criteria are
  verified; manual checks against a real reporting period require explicit
  authorization and must not expose private data.

### 9. Reproducible Local Environment

- Docker Compose must define the frontend, backend, worker, and PostgreSQL 15
  services with explicit health/readiness checks and persistent database
  storage. Windows Task Scheduler may trigger work through a host-local
  enqueue operation; the worker consumes durable jobs.
- Database schema changes must use versioned migrations and be safe to apply to
  an existing development database.
- Secrets and generated report outputs must be excluded from version control.
- Windows Task Scheduler may trigger the scheduled workflow; the application must
  fail visibly if required host services are unavailable. The Outlook bridge is
  not required in the initial four phases and is checked only if a later scope
  approves that integration.

## Governance

- A change that violates a principle must include an explicit, reviewed
  specification amendment explaining the reason and impact before implementation.
- When requirements conflict, protect customer data and prevent unreviewed
  stakeholder delivery first; record unresolved product decisions rather than
  inventing behavior.
- This constitution applies to all new specifications, plans, tasks, code, tests,
  and operational changes for this project.
