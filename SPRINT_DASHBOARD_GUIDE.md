# Team Sprint Progress Dashboard (Jira Cloud): Requirements and Build Guide

## 1. Requirements (from interview)

| Topic | Decision |
|---|---|
| Audience / use | Whole team: daily standups and sprint reviews |
| Delivery | Built-in Jira dashboard with gadgets (no custom code) |
| Platform | Jira Cloud (atlassian.net), Scrum board |
| Scope | One team, one board |
| Estimation | Story points |
| Blocked marker | Issue in the **Blocked** workflow status |
| Stale threshold | No update for **3 days** |
| Sharing | Project team only |
| Build approach | Built together, step by step, using this document |

**Content required:** sprint goal and days remaining; burndown; issues by status; blocked issues; workload per assignee; issues by type; velocity over past sprints; scope added after sprint start; stale issues.

## 2. Requirement-to-gadget mapping

Gadget names are from [Atlassian's gadget list](https://support.atlassian.com/jira-cloud-administration/docs/use-dashboard-gadgets/).

| Requirement | Gadget | Source / configuration | Notes |
|---|---|---|---|
| Days remaining | Days Remaining in Sprint | Board: team board | Built in |
| Sprint goal | Introduction | Type the goal as text | Manual each sprint (verify whether Sprint Health also shows it) |
| Overall sprint health | Sprint Health | Board: team board | Also helps with scope change (verify what it shows) |
| Burndown | Sprint Burndown | Board and active sprint, unit = **Story points** | Confirm how it selects the sprint |
| Issues by status | Pie Chart | Filter `F1`, statistic = Status | Or Two Dimensional gadget |
| Issues by type | Pie Chart | Filter `F1`, statistic = Issue Type | |
| Workload per assignee | Two Dimensional Filter Statistics | Filter `F1`, rows = Assignee, columns = Status | Counts issues. Points per person is not native (verify options) |
| Blocked issues | Filter Results | Filter `F2` | Lists key, summary, assignee |
| Stale issues | Filter Results | Filter `F3` | Sorted oldest update first |
| Scope added after start | Sprint Health, plus Filter Results `F4` | See JQL below | `F4` needs the sprint start date each sprint |
| Velocity (past sprints) | **No built-in gadget** | Board > Reports > Velocity Report | Link it from an Introduction gadget, or use a Marketplace app |

## 3. Saved filters (JQL)

Replace `KEY` with the project key. Create each under Filters > Advanced issue search > Save as.

- **F1 Sprint: All issues:** `project = KEY AND sprint in openSprints() ORDER BY rank`
- **F2 Sprint: Blocked:** `project = KEY AND sprint in openSprints() AND status = Blocked ORDER BY updated ASC`
- **F3 Sprint: Stale (3+ days):** `project = KEY AND sprint in openSprints() AND statusCategory != Done AND updated <= -3d ORDER BY updated ASC`
- **F4 Sprint: Scope added (approximate):** `project = KEY AND sprint in openSprints() AND Sprint changed AFTER "YYYY-MM-DD" ORDER BY created DESC`, where the date is the sprint start. It can also list issues that merely moved between sprints.

Share each filter with the project team.

## 4. Build steps

1. **Confirm prerequisites** (section 6) and that you can create filters and dashboards.
2. **Create filters** F1 to F4 and check each returns sensible results against the current sprint.
3. **Create the dashboard:** Dashboards > Create dashboard. Name it `<Team> Sprint Progress`, and choose a 2-column layout (or 3 for a wall screen).
4. **Add the gadgets** (Add gadget), in this order:
   1. Days Remaining in Sprint, then Sprint Health (top row).
   2. Introduction: sprint goal and a link to the Velocity Report.
   3. Sprint Burndown (wide): board, sprint, story points.
   4. Pie Chart (F1, Status) and Pie Chart (F1, Issue Type).
   5. Two Dimensional Filter Statistics (F1, Assignee by Status).
   6. Filter Results (F2): Blocked.
   7. Filter Results (F3): Stale.
   8. Filter Results (F4): Scope added.
5. **Set refresh:** on each gadget, set the auto-refresh interval (for example 15 minutes).
6. **Arrange for the standup screen:** put status gadgets at the top, burndown beside them, and blocked/stale lists at the bottom. Check it at full-screen size.
7. **Share:** Dashboard > Edit and share > share with the project (role or group). Do not use "Everyone".
8. **Validate:** compare gadget numbers with the board for the current sprint (counts per status, points burned, blocked and stale issues).
9. **Add a velocity link:** open the board's Velocity Report and paste its URL into the Introduction gadget.

## 5. Per-sprint upkeep

- Update the sprint goal text in the Introduction gadget.
- Update the sprint start date in filter F4.
- Check the burndown gadget points at the new active sprint.

## 6. To confirm when we build

- Project key and board name.
- The exact name of the **Blocked** status, and whether the workflow has more than one blocked-style status.
- Whether the project is company-managed or team-managed. The story points field name and some gadget options differ.
- Whether you have permission to create filters and dashboards, or need an admin.
- Sprint length.
- Whether gadget options (points per assignee, goal display, scope change) meet your needs; if not, the fallback is the board's own reports or a Marketplace app.
