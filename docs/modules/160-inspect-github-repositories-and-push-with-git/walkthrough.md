# Inspect GitHub Repositories and Push with Git - Hands-on Walkthrough

This walkthrough combines GitHub MCP for remote discovery and file reading with local Git commands for publishing a branch. It emphasizes checking the destination and current worktree before pushing.

## Prerequisites
- Complete Modules 130 and 140.
- GitHub MCP is authenticated; Git is installed locally.
- Have a local repository and a GitHub repository where you have push permission. Use a practice repository.
- Open the workspace at `c:/workspace/hello-genai/` (Windows) or `~/workspace/hello-genai/` (macOS/Linux). The default test workspace path is `./workspace/hello-genai/`.
- When choosing an AI model, Claude Sonnet 4.5 is recommended. Enable Agent Mode where available.

## What We'll Install/Build
- **GitHub MCP access**: used to confirm account context, search repositories, and retrieve files; no extra package is needed when the server is configured.
- **Local Git remote**: connects the existing local repository to the selected GitHub repository.
- **Remote branch**: receives the intended local commit history after verification.

## Before You Start
We will verify the GitHub identity and local Git state first. This reduces the risk of pushing to the wrong account, remote, or branch and helps ensure unrelated local files are not included.

## Steps
1. Use GitHub MCP's authenticated-user tool and note the returned login. This is the account context for subsequent repository searches.
2. Search repositories with the account login as the owner qualifier. Review the results and select the intended repository. Search results may omit private repositories if the token lacks permission.
3. Read the repository's README with the GitHub MCP file-content tool. Start with `README.md`; if it is not at the root, use the returned matching path or inspect the repository tree.
4. In the local terminal, inspect the current state:
   ```powershell
   git status --short --branch
   git branch --show-current
   git remote -v
   ```
   On macOS/Linux, run the same Git commands in a shell.
5. If `origin` is already configured, compare its fetch and push URLs with the intended repository. Do not replace an existing remote without confirming it is wrong. If there is no `origin`, add it using the HTTPS or SSH URL shown by GitHub:
   ```powershell
   git remote add origin https://github.com/OWNER/REPOSITORY.git
   ```
6. Confirm the local branch and target branch. Only push if the repository and commit history are intended for that destination. To publish the current local branch as remote `main`, use:
   ```powershell
   git push -u origin HEAD:main
   ```
   If the destination branch should use the local branch name instead, push that branch name explicitly.
7. Verify the push:
   ```powershell
   git remote -v
   git ls-remote --heads origin main
   git status --short --branch
   ```
   Confirm the remote branch points to the expected commit.
8. If repository creation or visibility is blocked by an Enterprise Managed User or organization policy, stop and use the organization's approved repository-request process. Do not try to bypass the restriction.

## What Happened
GitHub MCP helped identify the account, repository, and README path. Git handled the local remote and push. Checking status and remote refs confirms what changed and where it went.

## Summary
Use MCP to confirm the GitHub identity and repository, inspect local Git state before pushing, and verify the resulting remote branch.

## Success Criteria
- ✅ The GitHub account and destination repository were confirmed.
- ✅ The README was retrieved from its actual path.
- ✅ The local branch and worktree state were inspected before pushing.
- ✅ `origin` points to the intended repository.
- ✅ The remote branch references the expected commit.

## Understanding Check
1. What does the authenticated-user result confirm? Expected answer: which GitHub account the MCP connection is using.
2. Why might repository search not show every repository? Expected answer: access permissions, visibility, or search indexing can limit results.
3. Why inspect `git remote -v` before adding `origin`? Expected answer: to avoid replacing or duplicating an existing remote configuration.
4. What does `HEAD:main` mean in the push command? Expected answer: push the current checked-out commit to the remote branch named `main`.
5. How can you verify the push independently of the success message? Expected answer: inspect `git ls-remote --heads origin main` and compare the commit hash.

## Quiz
The five questions in the Understanding Check above are the quiz. Answer them before comparing your responses with the expected answers provided there.

## Troubleshooting
- **Repository search fails**: confirm the login qualifier, then check whether the account can access the repository.
- **README not found at root**: use the path returned by repository search or inspect the tree for the README location.
- **`origin` already exists**: inspect its URLs; keep it if correct, and ask before changing it.
- **Push is rejected**: check write permission, branch protection, remote history, and whether the correct branch was selected.
- **Repository creation is denied**: follow the organization policy; do not attempt to evade managed-account restrictions.

## Next Steps
Continue with [Module 170: Create Project Agent Instructions](../170-create-project-agent-instructions/about.md).
