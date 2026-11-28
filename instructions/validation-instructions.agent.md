- When asked to validate instructions for the Single Responsibility Principle (SRP), use this workflow and `./instructions/validate-instructions-rules.md`.
- Use this workflow when the user asks for an SRP audit or validation of instruction files.
- Ask for the directory containing the instruction files if it is not already clear. For this workspace, the instruction directory is `C:\workspace\hello-genai\instructions` and the workspace root is `C:\workspace\hello-genai`.
- If the user supplies a workspace root, use its `instructions/` subdirectory. Pass the workspace root to the Python script with `--root`.
- Read `./instructions/validate-instructions-rules.md` before running checks. The validator uses static, heading- and naming-based heuristics; do not describe its result as definitive semantic proof.
- Enumerate all `*.agent.md` files in the requested instruction directory recursively, excluding `main.agent.md` because it is a routing catalog, not a single-purpose workflow instruction. Include this validation instruction itself.
- Sort the file list by relative path and record the expected file count before validation.
- Generate results at `instructions/validate-results.md`. If an existing report would be replaced, tell the user before resetting it unless the user has explicitly requested a fresh report.
- Run `tools/validate-instructions.py` separately for each file, one at a time. Do not parallelize calls. The first call starts a fresh report using `--reset-report`; later calls append without that option.
- Invoke with the selected workspace root, rules file and report path, for example:
  + `..\.venv\Scripts\python tools\validate-instructions.py "C:\workspace\hello-genai\instructions\calculate-sla.agent.md" --root "C:\workspace\hello-genai" --rules "C:\workspace\hello-genai\instructions\validate-instructions-rules.md" --report "C:\workspace\hello-genai\instructions\validate-results.md" --reset-report`
  + For subsequent files, use the same command without `--reset-report`.
  + On macOS/Linux, use `../.venv/bin/python` and forward-slash paths.
- Continue after a file's validation outcome is `FAIL`; that is a validation result, not a script execution error. If the script exits nonzero, diagnose and retry. If execution cannot be recovered, document that file as `ERROR` and do not claim the batch is complete.
- After processing, verify the report contains exactly one result section for every enumerated file, with six rule statuses and justifications plus a final outcome per file. Confirm no instruction file was skipped or duplicated.
- Summarize the number of files processed and PASS/FAIL outcomes. State that results are static heuristic findings and identify any failures requiring human semantic review.
