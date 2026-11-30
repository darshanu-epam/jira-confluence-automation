---
description: Generate a concise weekly status report in Markdown.
---

# Create Status Report

Generate a weekly status report from the work completed, work blocked, and work planned.

## Format
- Output Markdown only.
- Tables only for content: one table per section. No bullet lists, paragraphs, or numbered lists.
- Maximum 40 lines for the required sections plus SLA Summary. Maximum 80 lines when all optional sections are included. Count the title, headings, table header and separator rows, and blank lines.
- Keep each cell to one short line. Use `-` for an empty cell.
- Put one blank line before and after every heading and table.

## Structure
Use exactly this structure and order. Required sections: Overall Status, Accomplishments, Blockers, Next Week. Optional sections (Incident Overview, SLA Summary, Sprint Progress, Risks and Decisions) are included only when their source data is supplied; otherwise omit them. Never fill an optional section with placeholders.

```markdown
# Weekly Status Report: [Team/Project] | Week of [YYYY-MM-DD]

## Overall Status

| Area | Status | Basis |
|---|---|---|
| Overall | [Green, Amber, or Red] | [Worst area and its value] |
| [Area] | [Green, Amber, or Red] | [Metric value and threshold] |

## Accomplishments

| Item | Outcome | Evidence |
|---|---|---|
| [Completed item] | [Result or metric] | [Ticket, commit, file, or test count] |

## Incident Overview ([mock or live] data, [start] to [end] IST)

| Metric | This Week | Last Week | Change |
|---|---|---|---|
| Reported | 0 | 0 | 0 |
| Addressed | 0 | 0 | 0 |
| Fixed | 0 | 0 | 0 |
| Backlog (open at end) | 0 | 0 | 0 |
| MTTA (hours) | - | - | - |
| MTTR (hours) | - | - | - |

## SLA Summary ([mock or live] data, [start] to [end] IST)

| Priority | Response Met | Response Breached | Response % | Resolution Met | Resolution Breached | Resolution % | At Risk |
|---|---|---|---|---|---|---|---|
| P1 | 0 | 0 | - | 0 | 0 | - | - |
| P2 | 0 | 0 | - | 0 | 0 | - | - |
| P3 | 0 | 0 | - | 0 | 0 | - | - |
| P4 | 0 | 0 | - | 0 | 0 | - | - |
| Overall | 0 | 0 | - | 0 | 0 | - | 0 |

## Sprint Progress ([sprint name], [start] to [end])

| Metric | Value |
|---|---|
| Planned points | 0 |
| Added mid-sprint | 0 |
| Completed points | 0 |
| Remaining points | 0 |
| Completion / expected | 0% / 0% |
| Pace | [Ahead, On track, or Behind] |

## Blockers

| Blocker | Impact | Evidence | Owner | Needed By |
|---|---|---|---|---|
| [Cause] | [Affected task or deliverable] | [Error, command, ticket, or user statement] | [Name or -] | [Date or -] |

## Risks and Decisions

| ID | Type | Description | Severity | Owner | Next Step |
|---|---|---|---|---|---|
| [RAID ID] | [Risk, Assumption, Issue, Dependency, or Decision] | [One line] | [High, Medium, or Low] | [Name or -] | [Action or date] |

## Next Week

| Action | Owner | Reference |
|---|---|---|
| [Planned item] | [Name or -] | [Ticket or file] |
```

- Write a single row `| None | - | - | - | - |` under Blockers when there are no blockers.
- Fill Overall Status from the RAG rules in `project-jira-automation/spec/project_spec.md` §5.5:
  + One row per area with supplied data: SLA compliance, Critical incidents, Sprint delivery, RAID exposure.
  + `Basis` states the value and the threshold applied, for example `SLA 94.0% (Amber: 90% to under 95%)`.
  + The `Overall` row is the worst status of the listed areas. With no supplied area data, use `-` for Status and `No data` for Basis.
- Fill Incident Overview from incident metrics (`project-jira-automation/spec/project_spec.md` §5.1), current and previous window:
  + `Change` is this week minus last week, with a sign. Use `-` for missing values.
  + MTTA and MTTR are in hours, rounded to one decimal.
- Fill the SLA Summary table from the output of `./instructions/calculate-sla.agent.md`:
  + Percentages come from `compliance_pct`, rounded to one decimal, with a `%` sign. Use `-` when the value is `null`.
  + The `Overall` row uses `overall`; the `At Risk` value is the `at_risk` total and appears in the `Overall` row only.
  + State in the heading whether the data is mock or live, and the window used.
  + Add a Blockers row for an SLA breach only when it stops work. Never list ticket keys or summaries outside Blockers.
- Fill Sprint Progress from sprint metrics (`project-jira-automation/spec/project_spec.md` §5.4). Add a `Velocity vs last 3 sprints` row only when closed-sprint data is supplied.
- Fill Risks and Decisions from the RAID table (`project-jira-automation/spec/project_spec.md` §4.6): list open High items first, then Decisions required, at most 5 rows.
- Order rows by importance: highest-impact items first.
- Privacy: team-level figures only. No per-person data, and no ticket keys or summaries outside Blockers.

## Evidence rules
- Every row must be backed by verifiable evidence: a ticket key, commit, file path, test result, metric, or a statement from the user. Do not report anything you cannot point to.
- A blocker must meet all of these conditions:
  + Work is stopped or cannot start because of it. A risk, a pending decision with an assumed default, or an open question that does not stop work is not a blocker.
  + It has a named cause: the missing item, system, access, or decision.
  + Its impact is stated: which task or deliverable is affected, by ticket key or file.
  + Its evidence is cited: an error, a failed command, a ticket or an explicit user statement.
- Blockers without an owner or needed-by date: put `-` in those cells, never invent the owner or date.
- Move non-blocking open questions to Next Week as an action row, such as "Confirm X" with reference `Q-02`, or omit them. Non-blocking risks go to Risks and Decisions when RAID data is supplied, otherwise to Next Week or omit.
- Status values in Overall Status must be derived from supplied data and the stated thresholds. Never assign a status by judgement alone.
- Accomplishments must cite the deliverable: file, commit, ticket, or test count that can be checked.
- If evidence for a row is missing, ask the user for it or omit the row. Do not infer blockers from the backlog or TODO lists alone.

## Style
- Professional, neutral tone.
- State facts, numbers, and ticket keys. Lead each cell with the outcome.
- No fluff words: avoid filler and intensifiers such as "very", "really", "just", "basically", "great", "amazing", "exciting", "various", "several", "etc.".
- Do not invent data. If information is missing, ask for it or omit the row.
- Do not add sections beyond the structure above, or introductions or closing remarks.

## Checklist
- [ ] Required sections present; optional sections only when their data is supplied
- [ ] One table per section, no bullet lists or paragraphs
- [ ] 40 lines or fewer (80 with all optional sections)
- [ ] Overall Status derived from data and thresholds
- [ ] Professional tone, no fluff words
- [ ] Every row has cited evidence; every blocker stops work and states cause and impact
