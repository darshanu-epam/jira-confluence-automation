---
description: Generate a concise weekly status report in Markdown.
---

# Create Status Report

Generate a weekly status report from the work completed, work blocked, and work planned.

## Format
- Output Markdown only.
- Maximum 20 lines in total, including the title and blank lines.
- Bullet points only. No paragraphs, tables, or numbered lists.

## Structure
Use exactly this structure and order:

```markdown
# Weekly Status Report: [Team/Project] | Week of [YYYY-MM-DD]

## Accomplishments
- [Completed item and its outcome]

## Blockers
- [Blocker]: [impact]; owner: [name]; needed by: [date]

## Next Week
- [Planned item and owner]
```

- Write "None" as the single bullet under Blockers when there are no blockers.
- Keep each bullet to one line.

## Evidence rules
- Every bullet must be backed by verifiable evidence: a ticket key, commit, file path, test result, metric, or a statement from the user. Do not report anything you cannot point to.
- A blocker must meet all of these conditions:
  + Work is stopped or cannot start because of it. A risk, a pending decision with an assumed default, or an open question that does not stop work is not a blocker.
  + It has a named cause: the missing item, system, access, or decision.
  + Its impact is stated: which task or deliverable is affected, by ticket key or file.
  + Its evidence is cited: an error, a failed command, a ticket or an explicit user statement.
- Blockers without an owner or needed-by date: state the cause and impact only, never invent the owner or date.
- Move non-blocking open questions and risks to Next Week as an action, such as "Confirm X (`Q-02`)", or omit them.
- Accomplishments must cite the deliverable: file, commit, ticket, or test count that can be checked.
- If evidence for a bullet is missing, ask the user for it or omit the bullet. Do not infer blockers from the backlog or TODO lists alone.

## Style
- Professional, neutral tone.
- State facts, numbers, and ticket keys. Lead each bullet with the outcome.
- No fluff words: avoid filler and intensifiers such as "very", "really", "just", "basically", "great", "amazing", "exciting", "various", "several", "etc.".
- Do not invent data. If information is missing, ask for it or omit the bullet.
- Do not add sections, introductions, or closing remarks.

## Checklist
- [ ] Markdown with the three sections only
- [ ] Bullets only
- [ ] 20 lines or fewer
- [ ] Professional tone, no fluff words
- [ ] Every bullet has cited evidence; every blocker stops work and states cause and impact
