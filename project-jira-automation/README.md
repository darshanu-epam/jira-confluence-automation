# Jira/Confluence L3 Support Reporting

The target web application and reporting requirements are documented in
[`spec/project_spec.md`](spec/project_spec.md); engineering principles are in
[`spec/constitution.md`](spec/constitution.md).

The target application uses React/Vite, Node/Express and PostgreSQL. The existing
Python package is retained as legacy/reference during migration.

- The backend, worker, and shared contracts use the npm workspaces configured
  at the repository root.
- Use Node.js `26.13.1` and npm `11.20.0`; run `npm ci` for a clean install.
- Run `npm run typecheck`, `npm run build`, `npm run lint`,
  `npm run format:check`, and `npm run test:unit` from this directory.
- For the Compose foundation, copy `.env.example` to `.env`, replace the
  placeholder password with a local-only value, then run `docker compose up
  --build`. The frontend is a temporary Nginx shell until Phase 2; PostgreSQL
  is only reachable on the Compose backend network. Run `docker compose down`
  to stop services while retaining the database volume.

- `apps/` - Frontend, backend and worker; the Outlook bridge is deferred
- `packages/shared/` - Shared application contracts
- `config/` - Non-secret report configuration
- `data/` - Mock data and generated output
