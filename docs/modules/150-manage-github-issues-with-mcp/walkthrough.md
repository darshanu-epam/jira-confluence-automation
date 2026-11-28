# Manage GitHub Issues with MCP - Hands-on Walkthrough

In this walkthrough, you will use GitHub MCP to find a task, avoid duplicate issues, and perform a small issue update in a repository you are authorized to access.

## Prerequisites
- Complete Modules 130 and 140.
- Connect GitHub MCP and authenticate with an account that can access the practice repository.
- Use a training or sandbox repository, not a production repository.
- Open the workspace at `c:/workspace/hello-genai/` (Windows) or `~/workspace/hello-genai/` (macOS/Linux). The default test workspace path is `./workspace/hello-genai/`.
- When choosing an AI model, Claude Sonnet 4.5 is recommended. Enable Agent Mode where available.

## What We'll Install/Build
- **GitHub MCP connection**: exposes repository and issue operations to the assistant; no extra package is needed if the server is already configured.
- **Practice issue**: a small, clearly named issue in a sandbox repository, used to verify create and update operations.
- **Repository label**: an existing label such as `training` to group practice issues.

## Before You Start
We will inspect repository access and search for the task before making changes. This avoids creating duplicate issues or writing to the wrong repository.

## Steps
1. Ask the assistant to show the authenticated GitHub account using the GitHub MCP user-profile tool. Confirm it is the account you intend to use.
2. Select your sandbox repository. Use GitHub MCP issue search or listing to search for the exact task title and a distinctive phrase from the task description. Check both open and closed issues when practical.
3. Inspect the requested label. Use the repository label lookup tool to confirm that the label exists. If it does not, create it through an approved repository interface or ask a repository administrator; do not assume that issue creation will create the label.
4. If a matching issue already exists, record its number and use the issue-read tool to inspect its title, body, labels, and state. Do not create another copy.
5. If no matching issue exists, ask GitHub MCP to create it with a concise title, the task description as the body, and the existing label. Review any issue form shown by the client and submit it yourself. A displayed form is pending; the issue is not created until it is submitted.
6. Add a comment to the existing or newly created issue with a short status update. Use issue update only when changing the issue title, description, labels, or state.
7. For a completed practice issue, request that it be closed with the completed state reason. Review and submit any confirmation form.
8. Read the issue again and verify its number, content, label, comment, and open or closed state.

## What Happened
You used search and read operations before writing, then verified the final issue state. This makes the work traceable and prevents duplicate task records.

## Summary
Search first, verify repository labels, make only necessary issue changes, and read the issue again to confirm the result.

## Success Criteria
- ✅ The authenticated account and target repository were checked.
- ✅ Existing issues were searched before creating anything.
- ✅ The requested label was confirmed before use.
- ✅ The issue change was reviewed and submitted.
- ✅ The final issue state was verified.

## Understanding Check
1. Why search for a task before creating an issue? Expected answer: to find an existing matching issue and prevent duplicate work records.
2. What does an issue form mean before it is submitted? Expected answer: the operation is pending; the issue has not yet been created or updated.
3. What should you do when a requested label is missing? Expected answer: create it through an approved repo interface if authorized, or ask an administrator; do not silently omit it.
4. When should you use a comment instead of editing the issue body? Expected answer: comments record progress or discussion; editing the body changes the task description.
5. What verifies that a close operation succeeded? Expected answer: re-read the issue and check that its state is closed with the intended reason.

## Quiz
The five questions in the Understanding Check above are the quiz. Answer them before comparing your responses with the expected answers provided there.

## Troubleshooting
- **Repository not found**: check the owner and repository spelling, then confirm the MCP account has access.
- **No search results**: check alternate task wording and list issues in the repository; search indexing may lag.
- **Label rejected**: verify the exact label spelling and create it through an authorized repository interface.
- **Issue still open**: confirm the close form was submitted, then read the issue state again.
- **Duplicate found**: stop creation and update or comment on the existing issue instead.

## Next Steps
Continue with [Module 160: Inspect GitHub Repositories and Push with Git](../160-inspect-github-repositories-and-push-with-git/about.md).
