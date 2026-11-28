# Create Project Agent Instructions - Hands-on Walkthrough

In this walkthrough, you will create a short project-specific agent instruction, register it in the instruction catalog, and check that the entry points to the right file.

## Prerequisites
- A workspace with an `instructions/` directory, `instructions/main.agent.md`, and `.github/copilot-instructions.md`.
- Access to edit files in the practice repository.
- Open the workspace at `c:/workspace/hello-genai/` (Windows) or `~/workspace/hello-genai/` (macOS/Linux). The default test workspace path is `./workspace/hello-genai/`.
- When choosing an AI model, Claude Sonnet 4.5 is recommended. Enable Agent Mode where available.

## What We'll Install/Build
- **Instruction file**: a focused Markdown workflow stored under `instructions/` with a verb-first filename ending in `.agent.md`.
- **Catalog entry**: a short description, keywords, and target glob in `instructions/main.agent.md` so matching requests route to the instruction.
- **Verification request**: a simple task phrasing used to confirm discoverability without changing unrelated files.

## Before You Start
Choose one workflow with clear boundaries. Instructions guide repeatable agent behavior; they should not become general documentation or duplicate an existing instruction.

## Steps
1. Read `instructions/main.agent.md` completely and identify the closest existing instruction. Read that linked instruction if the new workflow may overlap with it.
2. Define the instruction's single responsibility in one sentence. List the expected input, actions, and result before writing.
3. Choose a verb-first, hyphen-separated filename such as `check-release-notes.agent.md`. Confirm that it does not already exist.
4. Create the instruction under `instructions/`. Use concise Markdown bullets with specific actions. Add sections only when they materially improve navigation; include no unrelated workflows.
5. Add a catalog entry to `instructions/main.agent.md` with a one-line description, keywords matching likely user requests, and a target glob when the workflow is file-specific.
6. Verify that every linked file exists, that the keywords describe realistic trigger phrases, and that the target glob matches the intended files. Check the instruction and catalog for diagnostics or formatting issues.
7. Test discoverability by asking for a task that should match the new keywords. Confirm the instruction is selected and does not trigger for an unrelated request.
8. Review the diff and ensure no unrelated files or secrets are included. Commit the instruction and catalog entry together when the repository workflow calls for it.

## What Happened
The new instruction holds the workflow itself, while the catalog says when to load it. Keeping those roles separate helps make the guidance reusable and discoverable without loading every instruction on every request.

## Summary
Keep each instruction focused, store it in the agreed location, register realistic keywords and targets, and verify that links and routing work.

## Success Criteria
- ✅ The new instruction has a clear single responsibility.
- ✅ Its filename follows the project naming convention.
- ✅ `main.agent.md` includes accurate keywords and a matching target where applicable.
- ✅ All file references resolve and diagnostics are clear.
- ✅ A matching request routes to the new instruction without unrelated scope.

## Understanding Check
1. What belongs in the instruction file versus the catalog? Expected answer: actionable workflow details belong in the instruction; routing description, keywords, and target belong in the catalog.
2. Why keep one responsibility per instruction? Expected answer: focused instructions are easier to discover, reuse, and maintain.
3. What makes useful catalog keywords? Expected answer: natural phrases users are likely to include when requesting the workflow.
4. When should a target glob be included? Expected answer: when the instruction applies to a known file or path subset.
5. What should be checked before registering an instruction? Expected answer: naming, overlap, file references, scope, and whether the instruction already exists.

## Quiz
The five questions in the Understanding Check above are the quiz. Answer them before comparing your responses with the expected answers provided there.

## Troubleshooting
- **Instruction does not load**: check whether its trigger wording appears in the catalog keywords and whether the main catalog is loaded by the workspace entry point.
- **Instruction triggers too often**: make its keywords more specific and narrow the target glob.
- **Duplicate guidance**: compare existing instructions and link to shared guidance instead of copying it.
- **Broken references**: verify relative paths from the file containing each link.
- **Unclear scope**: rewrite the purpose as one workflow and move unrelated steps elsewhere.

## Next Steps
Apply the same approach to another repeated workflow, or publish the module and instruction changes through your team's review process.
