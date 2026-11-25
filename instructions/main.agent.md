# Instructions Catalog

Each entry below is an instruction file with a one-line description. Optional sub-fields after `+`:
- **Keywords** — trigger words/phrases: if user's request matches, load this instruction.
- **Target** — file glob pattern: if current file or context matches, consider this instruction relevant.
- **Exceptions** — edge cases or clarifications that don't fit in the one-liner.

---

- [`./instructions/creating-instructions.agent.md`](./creating-instructions.agent.md) — create, update and register instructions, skills and IDE wrappers.
  + Keywords: create instruction, update instruction, add instruction, instruction catalog, prompt file, wrapper, skill, bootstrap
  + Target: `instructions/**/*.agent.md`, `.github/prompts/*.prompt.md`
- [`./instructions/create-status-report.agent.md`](./create-status-report.agent.md) — generate a weekly status report in Markdown (tables only, overall RAG status, optional incident, SLA, sprint and RAID sections, max 40–80 lines).
  + Keywords: status report, weekly report, weekly status, accomplishments, blockers, next week
  + Target: `reports/*-status.md`
  + Exceptions: the Jira-based L3 report generator is specified in `project_spec.md`, not here.
- [`./instructions/calculate-sla.agent.md`](./calculate-sla.agent.md) — calculate response/resolution SLA, compliance, at-risk and breaches for incidents (input, steps, output, constraints).
  + Keywords: SLA, SLA calculation, compliance, breach, at risk, response time, resolution time, business hours
  + Target: `project-jira-automation/status_report/**/*.py`, `project-jira-automation/tests/**/*.py`
  + Exceptions: window and business-hours maths are tasks `C-10`, `C-11` in `backlog.md`; this instruction uses their results.