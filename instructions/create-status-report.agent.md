---
description: Generate a concise weekly status report in Markdown.
---

# Create Status Report

Generate a weekly status report from the work completed, work blocked, and work planned.

## Format
- Output Markdown only.
- Tables only for content: one table per section. No bullet lists, paragraphs, or numbered lists.
- Maximum 40 lines in total, including the title, headings, table header and separator rows, and blank lines.
- Keep each cell to one short line. Use `-` for an empty cell.
- Put one blank line before and after every heading and table.

## Structure
Use exactly this structure and order. The SLA Summary section is included only when SLA results are supplied; otherwise omit it.

```markdown
# Weekly Status Report: [Team/Project] | Week of [YYYY-MM-DD]

## Accomplishments

| Item | Outcome | Evidence |
|---|---|---|
| [Completed item] | [Result or metric] | [Ticket, commit, file, or test count] |

## SLA Summary ([mock or live] data, [start] to [end] IST)

| Priority | Response Met | Response Breached | Response % | Resolution Met | Resolution Breached | Resolution % | At Risk |
|---|---|---|---|---|---|---|---|
| P1 | 0 | 0 | - | 0 | 0 | - | - |
| P2 | 0 | 0 | - | 0 | 0 | - | - |
| P3 | 0 | 0 | - | 0 | 0 | - | - |
| P4 | 0 | 0 | - | 0 | 0 | - | - |
| Overall | 0 | 0 | - | 0 | 0 | - | 0 |

## Blockers

| Blocker | Impact | Evidence | Owner | Needed By |
|---|---|---|---|---|
| [Cause] | [Affected task or deliverable] | [Error, command, ticket, or user statement] | [Name or -] | [Date or -] |

## Next Week

| Action | Owner | Reference |
|---|---|---|
| [Planned item] | [Name or -] | [Ticket or file] |
```

- Write a single row `| None | - | - | - | - |` under Blockers when there are no blockers.
- Fill the SLA Summary table from the output of `./instructions/calculate-sla.agent.md`:
  + Percentages come from `compliance_pct`, rounded to one decimal, with a `%` sign. Use `-` when the value is `null`.
  + The `Overall` row uses `overall`; the `At Risk` value is the `at_risk` total and appears in the `Overall` row only.
  + State in the heading whether the data is mock or live, and the window used.
  + Add a Blockers row for an SLA breach only when it stops work. Never list ticket keys or summaries outside Blockers.
- Order rows by importance: highest-impact items first.

## Evidence rules
- Every row must be backed by verifiable evidence: a ticket key, commit, file path, test result, metric, or a statement from the user. Do not report anything you cannot point to.
- A blocker must meet all of these conditions:
  + Work is stopped or cannot start because of it. A risk, a pending decision with an assumed default, or an open question that does not stop work is not a blocker.
  + It has a named cause: the missing item, system, access, or decision.
  + Its impact is stated: which task or deliverable is affected, by ticket key or file.
  + Its evidence is cited: an error, a failed command, a ticket or an explicit user statement.
- Blockers without an owner or needed-by date: put `-` in those cells, never invent the owner or date.
- Move non-blocking open questions and risks to Next Week as an action row, such as "Confirm X" with reference `Q-02`, or omit them.
- Accomplishments must cite the deliverable: file, commit, ticket, or test count that can be checked.
- If evidence for a row is missing, ask the user for it or omit the row. Do not infer blockers from the backlog or TODO lists alone.

## Style
- Professional, neutral tone.
- State facts, numbers, and ticket keys. Lead each cell with the outcome.
- No fluff words: avoid filler and intensifiers such as "very", "really", "just", "basically", "great", "amazing", "exciting", "various", "several", "etc.".
- Do not invent data. If information is missing, ask for it or omit the row.
- Do not add sections beyond the structure above, or introductions or closing remarks.

## Checklist
- [ ] Markdown with the defined sections only (SLA Summary only when SLA data is supplied)
- [ ] One table per section, no bullet lists or paragraphs
- [ ] 40 lines or fewer
- [ ] Professional tone, no fluff words
- [ ] Every row has cited evidence; every blocker stops work and states cause and impact
