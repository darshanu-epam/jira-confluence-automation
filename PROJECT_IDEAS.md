# Jira/Confluence Automation Ideas for a Manager

## 1. Weekly Status Report Generator

**Problem it solves:** Managers spend hours each week collecting progress from Jira boards and writing status updates for stakeholders. The reports are inconsistent and often out of date by the time they are sent.

**What it does:** Pulls the week's sprint activity and publishes a formatted status page in Confluence, with an optional summary posted to email or chat.

**Data it needs:**
- Jira issues updated in the last 7 days (key, summary, status, assignee, priority, resolution date)
- Sprint or epic membership and sprint goals
- Blocked or flagged issues, with their blocker comments
- A Confluence space and parent page for publishing, plus a report template

## 2. Stale and At-Risk Work Alerts

**Problem it solves:** Tickets silently stall, miss due dates, or sit unassigned. Managers find out late, in standups or when a deadline has already slipped.

**What it does:** Runs daily, flags issues that are overdue, unassigned, or stuck in one status too long, and sends the manager (and assignees) a digest.

**Data it needs:**
- Open Jira issues with status, assignee, due date, and created/updated timestamps
- Status transition history (to calculate time in the current status)
- Thresholds, such as "In Progress for more than 5 days" or "due within 2 days"
- Team and assignee contact details for notifications

## 3. Team Workload and Capacity Dashboard

**Problem it solves:** Work is distributed unevenly and managers lack a quick view of who is overloaded or has spare capacity. This leads to burnout, missed estimates, and poor sprint planning.

**What it does:** Aggregates open work per person and per sprint, compares it to capacity, and publishes a dashboard page in Confluence that refreshes automatically.

**Data it needs:**
- Open Jira issues per assignee, with story points or time estimates
- Current and upcoming sprint scope
- Team member capacity (working days, planned leave, part-time allocation)
- Historical velocity from past sprints to forecast realistic load
