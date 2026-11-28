# Single Responsibility Validation Rules

These rules assess one standalone instruction file (`*.agent.md`) at a time. The script returns `PASS` or `FAIL` for every rule and sets the file outcome to `PASS` only when all rules pass. The checks are static signals for Single Responsibility Principle (SRP), not a substitute for human semantic review; each result must include the file evidence used.

## SRP-1 — Valid instruction target

**Pass when:** The input exists, is a readable `*.agent.md` file under the supplied `instructions/` root, and is not the `main.agent.md` catalog. The catalog routes requests; it is not a single-purpose workflow instruction.

## SRP-2 — One primary intent

**Pass when:** The file has one clear primary label from its H1 heading or, when no H1 is used, its filename. That label contains exactly one recognized action verb. Supporting section headings do not count as additional primary intents.

## SRP-3 — Name and purpose alignment

**Pass when:** At least half of the meaningful words in the filename's task stem are present in the primary label or frontmatter description. Ignore generic words such as `agent`, `instruction`, and `instructions`.

## SRP-4 — Bounded applicability

**Pass when:** The instruction states when it applies or where its scope ends. Evidence may be a single-purpose frontmatter description, a `When to Use`, `Scope`, `Constraints`, or `Exceptions` section, or explicit phrases such as `Do not use`, `not for`, or `when asked to`.

## SRP-5 — Supporting sections do not introduce separate workflows

**Pass when:** Action-oriented section headings do not introduce a second primary action unrelated to the file's purpose. Also flag broad customization instructions when headings independently cover three or more primitives/platforms such as skills, hooks, prompts, custom agents, VS Code, Cursor, or Claude Code. This is a conservative structural signal and should be manually reviewed when it fails.

## SRP-6 — Decomposition signal

**Pass when:** The file is no more than 700 lines. More than 700 lines is a decomposition warning from the authoring guidance and is reported as a failure signal; line count alone does not prove an SRP violation.

## Result interpretation

- **PASS:** All six static rules passed; the file shows no structural SRP warning under these rules.
- **FAIL:** At least one rule failed. The report must list each failed rule and its evidence. A failed heuristic is a review signal, not definitive proof that the content violates SRP.
- The report must identify the exact file path, every rule's status and justification, and the final outcome.
