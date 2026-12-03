# Instructions Catalog

Each entry below is an instruction file with a one-line description. Optional sub-fields after `+`:
- **Keywords** — trigger words/phrases: if user's request matches, load this instruction.
- **Target** — file glob pattern: if current file or context matches, consider this instruction relevant.
- **Exceptions** — edge cases or clarifications that don't fit in the one-liner.

---

- [`./instructions/creating-instructions.agent.md`](./creating-instructions.agent.md) — create, update and register instructions, skills and IDE wrappers.
  + Keywords: create instruction, update instruction, add instruction, instruction catalog, prompt file, wrapper, skill, bootstrap
  + Target: `instructions/**/*.agent.md`, `.github/prompts/*.prompt.md`
- [`./instructions/create-training-module.agent.md`](./create-training-module.agent.md) — create training modules with structured descriptions, hands-on walkthroughs, sequence links, and quality checks.
  + Keywords: create training module, new module, module walkthrough, training plan
  + Target: `docs/modules/**`
- [`./instructions/validation-instructions.agent.md`](./validation-instructions.agent.md) — run the per-file SRP validator across instruction files and generate a complete results report.
  + Keywords: validate instructions, Single Responsibility Principle, SRP audit, instruction quality
  + Target: `instructions/**/*.agent.md`
  + Exceptions: excludes `main.agent.md`, which is a routing catalog rather than a standalone workflow instruction.
- [`./instructions/create-status-report.agent.md`](./create-status-report.agent.md) — generate a weekly status report in Markdown (tables only, overall RAG status, optional incident, SLA, sprint and RAID sections, max 40–80 lines).
  + Keywords: status report, weekly report, weekly status, accomplishments, blockers, next week
  + Target: `reports/*-status.md`
  + Exceptions: the Jira-based L3 report generator is specified in `project-jira-automation/spec/project_spec.md`, not here.
- [`./instructions/calculate-sla.agent.md`](./calculate-sla.agent.md) — calculate response/resolution SLA, compliance, at-risk and breaches for incidents (input, steps, output, constraints).
  + Keywords: SLA, SLA calculation, compliance, breach, at risk, response time, resolution time, business hours
  + Target: `project-jira-automation/status_report/**/*.py`, `project-jira-automation/tests/**/*.py`
  + Exceptions: window and business-hours maths are tasks `C-10`, `C-11` in `backlog.md`; this instruction uses their results.
- [`./instructions/calculate-compound-interest.agent.md`](./calculate-compound-interest.agent.md) — calculate compound interest, final amount and interest earned with `tools/compound_interest.py`.
  + Keywords: compound interest, final amount, interest earned, future value, principal, annual rate, compounding
  + Target: `tools/compound_interest.py`
  + Exceptions: not for simple interest, loan amortisation, recurring deposits or variable rates.
- [`./instructions/retrieve-sprint-stats.agent.md`](./retrieve-sprint-stats.agent.md) — retrieve the active sprint and last 2 closed sprints with issues, story points, status, proposed end date and assignee using `tools/retrieve-sprint-stats.py`.
  + Keywords: sprint, sprint stats, sprint status, story points, sprint issues, active sprint, closed sprints, board
  + Target: `tools/retrieve-sprint-stats.py`
  + Exceptions: not for incident or SLA data (use `calculate-sla.agent.md`); needs a board ID or `--mock`.
- [`./instructions/calculate-incident-metrics.agent.md`](./calculate-incident-metrics.agent.md) — calculate reported, addressed, fixed, backlog and reopened counts with percentages for production defects and problems in the active sprint using `tools/calculate-incident-metrics.py`.
  + Keywords: incident metrics, incident statistics, production defects, problems, reported, addressed, fixed, backlog, reopened
  + Target: `tools/calculate-incident-metrics.py`
  + Exceptions: not for SLA results (use `calculate-sla.agent.md`), past sprints, MTTA or MTTR; needs a board ID or `--mock`.
- [`./instructions/calculate-sprint-metrics.agent.md`](./calculate-sprint-metrics.agent.md) — calculate planned, added, completed and remaining points, completion %, expected %, pace and blocked items for the active sprint using `tools/calculate-sprint-metrics.py`.
  + Keywords: sprint metrics, sprint progress, completion, expected, pace, ahead, behind, on track, planned, added mid-sprint, blocked items
  + Target: `tools/calculate-sprint-metrics.py`
  + Exceptions: not for incident counts (use `calculate-incident-metrics.agent.md`), past sprints or velocity; needs a board ID or `--mock`.
- [`./instructions/github-issue-show-failure-reason.agent.md`](./github-issue-show-failure-reason.agent.md) — resolve the issue that shows the failure reason for failed report runs in the run list.
  + Keywords: failure reason, failed run, run list, failure code, BUG-002, show failure reason
  + Target: `project-jira-automation/apps/backend/src/jobs/**`, `project-jira-automation/apps/frontend/src/features/report/**`
  + Exceptions: not for the default `MOCK_REPORT` config (BUG-001) or the artifacts column (BUG-003).