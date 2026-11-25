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
