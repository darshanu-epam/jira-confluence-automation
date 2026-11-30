- Important! Always follow the instructions in `./instructions/main.agent.md` file.
- Always load the file completely, not partially.
- It contains links to other files with instructions.
- You should reload it in **every prompt** to get the latest instructions - because of the dynamic nature of the project.

# Copilot Instructions

## Repository overview
- `project-jira-automation/`: Jira/Confluence weekly L3 support reporting project. The target application uses React/Vite, Node/Express and PostgreSQL; the existing Python package is legacy/reference during migration. See `project-jira-automation/spec/project_spec.md`, `project-jira-automation/spec/constitution.md` and `backlog.md`.
- `calculator/`, `hello.py`, `work/`: small Python exercises and module reports.
- `reports/`: status report template, instructions and `TODO.md`.
- `instructions/`: agent instruction files, such as `create-status-report.agent.md` for weekly status reports.

## Web application conventions
- For `project-jira-automation/apps/` and `packages/`, follow `project-jira-automation/spec/project_spec.md` and `project-jira-automation/spec/constitution.md`.
- The existing Python implementation is legacy/reference during migration; do not extend it for new web features.

## Legacy Python conventions
- These conventions apply only to the existing Python modules and tests.
- Python 3 with type hints; use the standard library where practical.
- Use the repository `.venv` (`.\.venv\Scripts\python`). Run tests from `project-jira-automation` with `..\.venv\Scripts\python -m pytest`.
- Add tests alongside each feature in `project-jira-automation/tests/`.

## Security
- Never commit secrets. Jira credentials come from `.env` (git-ignored) or environment variables.
- Never log or print API tokens.

## Reports and documentation
- Weekly status reports follow `instructions/create-status-report.agent.md`: Markdown, one table per section, 40 lines maximum (80 with optional sections), professional tone, no filler words, evidence cited for every row.
- Keep `reports/TODO.md` and `backlog.md` checkboxes current when work is completed.
- Windows environment: use PowerShell and backslash paths in commands.
