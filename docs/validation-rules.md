# Training Module Validation Rules

Apply these rules to every module under `docs/modules/`. A module passes only when every applicable check passes. Treat optional guidance as required only when the module uses that feature or the project explicitly requires it.

1. **Module directory and required files**
   - The module is located at `docs/modules/[number]-[descriptive-name-with-dashes]/`.
   - The folder name is concise, uses dashes, and describes the skill.
   - Both `about.md` and `walkthrough.md` exist in the module folder. A `tools/` directory is optional and should only be included when the walkthrough needs its resources.
   - The module number follows the sequence in `docs/training-plan.md` and leaves room for insertions. Use increments of 10 for the main sequence and intermediate numbers when inserting modules.

2. **About page content and order**
   - `about.md` has a module-name H1, a realistic `**Duration:** 5-7 minutes`, and a one-sentence actionable `**Skill:**` statement.
   - The `**👉 [Start hands-on walkthrough](walkthrough.md)**` link follows the Skill statement and resolves to the module's walkthrough.
   - It includes Topics, Learning Outcome, and Prerequisites sections. Topics are concrete, and the outcome is measurable or verifiable.

3. **Walkthrough structure and steps**
   - `walkthrough.md` has a module-name H1 ending in `- Hands-on Walkthrough`, an introductory paragraph, Prerequisites, and `What We'll Install/Build`.
   - Hands-on actions use numbered Markdown steps (`1.`). Each step is clear, actionable, and has an observable verification where appropriate.
   - Complex actions explain what will happen beforehand and what happened afterward.

4. **Practical details and platform guidance**
   - The walkthrough supplies relevant paths, commands, URLs, and expected results so learners can perform and verify the work.
   - Directory examples include both `c:/workspace/hello-genai/` for Windows and `~/workspace/hello-genai/` for macOS/Linux, and use `./workspace/hello-genai/` as the default test workspace path.
   - It does not prescribe keyboard shortcuts or hotkeys. Where AI models or assistant setup are relevant, it recommends Claude Sonnet 4.5 and mentions Agent Mode.

5. **Learning and completion checks**
   - The walkthrough contains `Summary` and `Quiz` sections as project-required headings.
   - `Success Criteria` includes a checklist with a `✅` for each expected accomplishment.
   - `Understanding Check` contains 5-7 questions about key concepts, with expected answers or key points. Questions test understanding rather than recall alone.
   - It includes a `Troubleshooting` section for likely problems and a `Next Steps` section that points to a sensible follow-on.

6. **Sequence, prerequisites, and links**
   - The module is listed in the correct position in `docs/training-plan.md` using the link format `modules/[number]-[name]/about.md`.
   - Folder sequence agrees with the training plan; prerequisites refer to existing prior modules or clearly named knowledge.
   - All relative links and referenced local files resolve. Any screenshot or tool resource reference points to an existing artifact.
