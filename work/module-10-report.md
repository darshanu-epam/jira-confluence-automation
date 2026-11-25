# Module 10 Completion Report

## Instruction Files
```
    Directory: C:\workspace\hello-genai\instructions


Mode          LastWriteTime Length Name                          
----          ------------- ------ ----                          
-a---- 25-11-2026     17:55   4673 calculate-sla.agent.md        
-a---- 25-11-2026     17:02   1357 create-status-report.agent.md 
-a---- 25-11-2026     17:40  16823 creating-instructions.agent.md
-a---- 25-11-2026     17:56   1712 main.agent.md                 
```

## main.agent.md Contents
~~~~markdown
# Instructions Catalog

Each entry below is an instruction file with a one-line description. Optional sub-fields after `+`:
- **Keywords** — trigger words/phrases: if user's request matches, load this instruction.
- **Target** — file glob pattern: if current file or context matches, consider this instruction relevant.
- **Exceptions** — edge cases or clarifications that don't fit in the one-liner.

---

- [`./instructions/creating-instructions.agent.md`](./creating-instructions.agent.md) — create, update and register instructions, skills and IDE wrappers.
  + Keywords: create instruction, update instruction, add instruction, instruction catalog, prompt file, wrapper, skill, bootstrap
  + Target: `instructions/**/*.agent.md`, `.github/prompts/*.prompt.md`
- [`./instructions/create-status-report.agent.md`](./create-status-report.agent.md) — generate a weekly status report in Markdown (bullets only, max 20 lines).
  + Keywords: status report, weekly report, weekly status, accomplishments, blockers, next week
  + Target: `reports/*-status.md`
  + Exceptions: the Jira-based L3 report generator is specified in `project_spec.md`, not here.
- [`./instructions/calculate-sla.agent.md`](./calculate-sla.agent.md) — calculate response/resolution SLA, compliance, at-risk and breaches for incidents (input, steps, output, constraints).
  + Keywords: SLA, SLA calculation, compliance, breach, at risk, response time, resolution time, business hours
  + Target: `project-jira-automation/status_report/**/*.py`, `project-jira-automation/tests/**/*.py`
  + Exceptions: window and business-hours maths are tasks `C-10`, `C-11` in `backlog.md`; this instruction uses their results.
~~~~

## Sample Instruction
- File: calculate-sla.agent.md
- Contents:
~~~~markdown
- Use this instruction to calculate SLA results for incidents. Source: `project_spec.md` §5.2–5.3. Backlog tasks: `C-11`, `C-16`, `C-17`, `C-18`, tests `T-03`, `T-04` in `backlog.md`.
- Input format:
  + Window: `start`, `end` as timezone-aware datetimes (IST). Default Monday 00:00 to Friday 18:00, end clipped to run time. See `C-10`.
  + Incidents: list of normalised issues (`status_report/models.py` `Issue`) with `key`, `summary`, `issue_type`, `priority` (`P1`–`P4`), `status`, `created`, `resolved` (nullable) and `transitions` (`at`, `from_status`, `to_status`).
  + Scope: issues of type Incident, plus Bugs marked as production (config marker). Exclude Problems, Service Requests and planned work.
  + Config (`config/report_config.yaml`, never hardcode): SLA targets, clock per priority, business hours, `at_risk_threshold` (default `0.8`), paused statuses (default `Waiting for customer`).
  + Default targets: `P1` respond 15 min, resolve 4 h, 24x7. `P2` 30 min, 8 h, 24x7. `P3` 4 h, 5 business days, business hours. `P4` 1 business day, 10 business days, business hours.
  + Default business hours: Mon–Fri 09:00–18:00 IST. One business day equals the length of that day (9 h).
- Processing steps:
  + Step 1: map priority with the config map (`Highest`=`P1`, `High`=`P2`, `Medium`=`P3`, `Low`/`Lowest`=`P4`). Unmapped priority becomes `P3` and logs a warning.
  + Step 2: compute elapsed time between two instants using the priority clock (`24x7` or business hours), minus all time spent in paused statuses. Reconstruct status intervals from `transitions`.
  + Step 3: response SLA, for incidents created in the window.
    - First response = first transition out of `To Do`.
    - Met: first response elapsed time ≤ respond target.
    - Breached: elapsed > target, or no response and time since creation (to window end) > target.
    - Pending: no response yet and still inside target. Do not count.
  + Step 4: resolution SLA, for incidents resolved in the window, plus open incidents already beyond the resolve target at window end.
    - Met: resolved and elapsed ≤ resolve target.
    - Breached: resolved with elapsed > target, or open with elapsed (to window end) > target.
    - Open and inside target: do not count.
  + Step 5: compliance % = `met / (met + breached)` per priority and overall, for response and resolution separately. No counted incidents means `null`, not 100%.
  + Step 6: at-risk = open incidents with elapsed ≥ `at_risk_threshold` × resolve target and not yet breached.
  + Step 7: breach list, sorted by priority then by overrun descending.
  + Step 8: reopened incidents (Resolved/Closed back to an active status) restart as open; use the latest resolution for elapsed time.
  + Step 9: run for the current window and the previous window (shifted back 7 days) so the trend can be shown.
- Output format:
  + JSON-serialisable structure, written into `metrics.json` under `sla`. Example:
```json
{
  "window": {"start": "2026-11-16T00:00:00+05:30", "end": "2026-11-20T18:00:00+05:30"},
  "response": {"overall": {"met": 9, "breached": 1, "compliance_pct": 90.0}, "by_priority": {"P1": {"met": 2, "breached": 0, "compliance_pct": 100.0}}},
  "resolution": {"overall": {"met": 8, "breached": 2, "compliance_pct": 80.0}, "by_priority": {}},
  "at_risk": 2,
  "breaches": [{"key": "L3-102", "priority": "P1", "issue_type": "Incident", "summary": "Payment gateway timeouts", "kind": "resolution", "actual_minutes": 300, "target_minutes": 240, "state": "Resolved"}]
}
```
  + Include every priority `P1`–`P4` in `by_priority`, with zeros when empty.
  + Round percentages to one decimal. Store durations as integer minutes.
  + Record the status interpretation used (for example which statuses paused the clock) next to the figures for audit.
- Constraints:
  + Pure functions: no network or file access inside the calculation. Take the window and `as_of` time as arguments, never read the system clock.
  + All values come from config, with the spec defaults. Changing statuses or targets needs no code change.
  + Assumptions to confirm are `Q-03` (Waiting pauses, Blocked does not) and `Q-04` (business hours); keep them configurable.
  + Keys and summaries appear only for breaches. No assignee or per-person data in the output.
  + Never silently skip an incident: log a warning for missing or inconsistent data (resolved before created, unknown priority) and list the keys in the output.
  + Cover with unit tests: met, breached, pending, unacknowledged past target, at-risk at 79% and 80%, weekend spans, paused intervals, all four priorities (`T-03`, `T-04`).
~~~~
