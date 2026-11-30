---
description: Calculate response and resolution SLA, compliance, at-risk incidents and breaches from incident data.
---

# Calculate SLA

Calculate SLA results for incidents for one reporting window. Source: `project-jira-automation/spec/project_spec.md` §5.2–5.3. Backlog tasks: `C-11`, `C-16`, `C-17`, `C-18`, tests `T-03`, `T-04` in `backlog.md`. Implementation: `project-jira-automation/status_report/sla.py`.

## Input Format

| Input | Format | Notes |
|---|---|---|
| Window | `start`, `end` as timezone-aware datetimes (IST) | Default Monday 00:00 to Friday 18:00, end clipped to run time (`C-10`) |
| Incidents | List of normalised issues (`status_report/models.py` `Issue`) | Fields: `key`, `summary`, `issue_type`, `priority` (`P1`–`P4`), `status`, `status_category`, `created`, `resolved` (nullable), `labels`, `transitions` (`at`, `from_status`, `to_status`) |
| Scope | Issue type Incident, plus Bug marked as production | Exclude Problems, Service Requests and planned work |
| Config | Values from `config/report_config.yaml`, never hardcoded | SLA targets, clock per priority, business hours, `at_risk_threshold` (default `0.8`), paused statuses (default `Waiting for customer`), production marker |

Default SLA targets:

| Priority | Respond | Resolve | Clock |
|---|---|---|---|
| P1 | 15 min | 4 hours | 24x7 |
| P2 | 30 min | 8 hours | 24x7 |
| P3 | 4 hours | 5 business days | Business hours |
| P4 | 1 business day | 10 business days | Business hours |

- Default business hours: Mon–Fri 09:00–18:00 IST. One business day equals the length of that day (9 h).

## Processing Steps

| Step | Action | Rule |
|---|---|---|
| 1 | Map priority | `Highest`=`P1`, `High`=`P2`, `Medium`=`P3`, `Low`/`Lowest`=`P4` from config. Unmapped priority becomes `P3` and logs a warning |
| 2 | Compute elapsed time | Use the priority clock (24x7 or business hours). Subtract all time in paused statuses, reconstructed from `transitions` |
| 3 | Response SLA | Incidents created in the window. First response = first transition out of `To Do` |
| 4 | Resolution SLA | Incidents resolved in the window, plus open incidents already beyond the resolve target at window end |
| 5 | Compliance | `met / (met + breached)` per priority and overall, for response and resolution separately. No counted incidents gives `null`, not 100% |
| 6 | At risk | Open incidents with elapsed ≥ `at_risk_threshold` × resolve target and not yet breached |
| 7 | Breach list | Sort by priority, then by overrun descending |
| 8 | Reopened incidents | Resolved/Closed back to an active status counts as open; use the latest resolution for elapsed time |
| 9 | Trend | Run for the current window and the previous window (shifted back 7 days) |

Outcome rules for steps 3 and 4:

| SLA | Met | Breached | Not counted |
|---|---|---|---|
| Response | First response elapsed ≤ respond target | Elapsed > target, or no response and time since creation (to window end) > target | No response yet and still inside target |
| Resolution | Resolved and elapsed ≤ resolve target | Resolved with elapsed > target, or open with elapsed (to window end) > target | Open and inside target |

## Output Format

JSON-serialisable structure, written into `metrics.json` under `sla`:

```json
{
  "window": {"start": "2026-11-16T00:00:00+05:30", "end": "2026-11-20T18:00:00+05:30"},
  "response": {"overall": {"met": 9, "breached": 1, "compliance_pct": 90.0}, "by_priority": {"P1": {"met": 2, "breached": 0, "compliance_pct": 100.0}}},
  "resolution": {"overall": {"met": 8, "breached": 2, "compliance_pct": 80.0}, "by_priority": {}},
  "at_risk": 2,
  "breaches": [{"key": "L3-102", "priority": "P1", "issue_type": "Incident", "summary": "Payment gateway timeouts", "kind": "resolution", "actual_minutes": 300, "target_minutes": 240, "state": "Resolved"}],
  "data_warnings": [],
  "assumptions": {"paused_statuses": ["Waiting for customer"], "at_risk_threshold": 0.8}
}
```

- Include every priority `P1`–`P4` in `by_priority`, with zeros when empty.
- Round percentages to one decimal. Store durations as integer minutes.
- Record the status interpretation used (for example which statuses paused the clock) next to the figures for audit.

When the result is shown to people, present it as the table used by `./instructions/create-status-report.agent.md` (SLA Summary):

| Priority | Response Met | Response Breached | Response % | Resolution Met | Resolution Breached | Resolution % | At Risk |
|---|---|---|---|---|---|---|---|
| P1 | 0 | 0 | - | 0 | 0 | - | - |
| P2 | 0 | 0 | - | 0 | 0 | - | - |
| P3 | 0 | 0 | - | 0 | 0 | - | - |
| P4 | 0 | 0 | - | 0 | 0 | - | - |
| Overall | 0 | 0 | - | 0 | 0 | - | 0 |

- Heading: `SLA Summary ([mock or live] data, [start] to [end] IST)`.
- Use `compliance_pct` with a `%` sign, or `-` when `null`. The `At Risk` total appears in the `Overall` row only.
- List breaches in a second table, only when there are breaches:

| Key | Priority | Type | Summary | Kind | Actual (min) | Target (min) | State |
|---|---|---|---|---|---|---|---|
| [Ticket key] | [P1–P4] | [Issue type] | [Summary] | [response or resolution] | [Minutes] | [Minutes] | [Status] |

## Constraints

- Pure functions: no network or file access inside the calculation. Take the window and `as_of` time as arguments, never read the system clock.
- All values come from config, with the spec defaults. Changing statuses or targets needs no code change.
- Assumptions to confirm are `Q-03` (Waiting pauses, Blocked does not) and `Q-04` (business hours); keep them configurable.
- Keys and summaries appear only for breaches. No assignee or per-person data in the output.
- Never silently skip an incident: log a warning for missing or inconsistent data (resolved before created, unknown priority) and list the keys in `data_warnings`.
- State whether the data is mock or live whenever results are shown.
- Cover with unit tests: met, breached, pending, unacknowledged past target, at-risk at 79% and 80%, weekend spans, paused intervals, all four priorities (`T-03`, `T-04`).

## Checklist

- [ ] Scope limited to Incidents and production Bugs
- [ ] Elapsed time uses the priority clock and excludes paused statuses
- [ ] Pending incidents not counted; `null` compliance when nothing counted
- [ ] All priorities `P1`–`P4` present in the output
- [ ] Mock or live data and the window stated
- [ ] No per-person data; keys and summaries only for breaches
