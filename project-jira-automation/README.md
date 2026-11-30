# Jira/Confluence L3 Support Reporting

The target web application and reporting requirements are documented in
[`spec/project_spec.md`](spec/project_spec.md); engineering principles are in
[`spec/constitution.md`](spec/constitution.md).

The target application uses React/Vite, Node/Express and PostgreSQL. The existing
Python package is retained as legacy/reference during migration.

- `apps/` - Frontend, backend, worker and Windows-hosted Outlook bridge
- `packages/shared/` - Shared application contracts
- `config/` - Non-secret report configuration
- `data/` - Mock data and generated output
