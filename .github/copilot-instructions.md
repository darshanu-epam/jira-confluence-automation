- Important! Always follow the instructions in `./instructions/main.agent.md` file.
- Always load the file completely, not partially.
- It contains links to other files with instructions.
- You should reload it in **every prompt** to get the latest instructions - because of the dynamic nature of the project.

# Copilot Instructions

## Repository overview
- `project-jira-automation/`: Python weekly L3 support status report generator (Jira data fetching, metrics, deck and email output). See `project_spec.md` for the specification and `backlog.md` for the task list.
- `calculator/`, `hello.py`, `work/`: small Python exercises and module reports.
- `reports/`: status report template, instructions and `TODO.md`.
- `instructions/`: agent instruction files, such as `create-status-report.agent.md` for weekly status reports.

## Python conventions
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
