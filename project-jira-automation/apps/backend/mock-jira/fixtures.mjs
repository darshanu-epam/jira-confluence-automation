// Synthetic Jira data for local verification. No real site, people, or tickets: keys use the SYN
// prefix and assignees are placeholders. The sprint field ID and story-point field ID match the
// mock configuration used by the verification script.

export const SPRINT_FIELD = 'customfield_10020';
export const POINTS_FIELD = 'customfield_10016';

const issue = (key, { type = 'Story', status = 'In Progress', points = null, sprints = [], priority = 'High' } = {}) => ({
  key,
  fields: {
    issuetype: { name: type },
    priority: priority === null ? null : { name: priority },
    status: { name: status },
    created: '2026-11-23T09:00:00+05:30',
    resolutiondate: status === 'Done' ? '2026-11-26T15:00:00+05:30' : null,
    assignee: { accountId: 'SYN-USER-01' },
    [POINTS_FIELD]: points,
    [SPRINT_FIELD]: sprints,
  },
  changelog: { total: 0, histories: [] },
});

export const ACTIVE_SPRINT = {
  id: 7,
  name: 'SYN Sprint 7',
  state: 'active',
  startDate: '2026-11-23T09:00:00+05:30',
  endDate: '2026-11-30T18:00:00+05:30',
};

const sprintRef = (sprint) => ({ id: sprint.id, name: sprint.name, state: sprint.state });

export const CLOSED_SPRINTS = [
  { id: 4, name: 'SYN Sprint 4', state: 'closed', startDate: '2026-11-09T09:00:00+05:30', endDate: '2026-11-16T18:00:00+05:30' },
  { id: 3, name: 'SYN Sprint 3', state: 'closed', startDate: '2026-11-02T09:00:00+05:30', endDate: '2026-11-09T18:00:00+05:30' },
  { id: 2, name: 'SYN Sprint 2', state: 'closed', startDate: '2026-10-26T09:00:00+05:30', endDate: '2026-11-02T18:00:00+05:30' },
  { id: 1, name: 'SYN Sprint 1', state: 'closed', startDate: '2026-10-19T09:00:00+05:30', endDate: '2026-10-26T18:00:00+05:30' },
];

// Active sprint issues: a mix of done, in-progress, and an unpointed item.
export const ACTIVE_SPRINT_ISSUES = [
  issue('SYN-101', { status: 'Done', points: 5, sprints: [sprintRef(ACTIVE_SPRINT)] }),
  issue('SYN-102', { status: 'Done', points: 3, sprints: [sprintRef(ACTIVE_SPRINT)] }),
  issue('SYN-103', { status: 'In Progress', points: 3, sprints: [sprintRef(ACTIVE_SPRINT)] }),
  issue('SYN-104', { status: 'To Do', points: 5, sprints: [sprintRef(ACTIVE_SPRINT)] }),
];

// Closed sprint issues keyed by sprint ID. Sprint 4 has no points, so it is unusable for velocity.
export const CLOSED_SPRINT_ISSUES = {
  4: [issue('SYN-201', { status: 'Done', points: null, sprints: [sprintRef(CLOSED_SPRINTS[0])] })],
  3: [issue('SYN-301', { status: 'Done', points: 6, sprints: [sprintRef(CLOSED_SPRINTS[1])] })],
  2: [issue('SYN-302', { status: 'Done', points: 9, sprints: [sprintRef(CLOSED_SPRINTS[2])] })],
  1: [issue('SYN-303', { status: 'Done', points: 12, sprints: [sprintRef(CLOSED_SPRINTS[3])] })],
};

// Incident and request issues for the JQL search endpoint.
export const SEARCH_ISSUES = [
  issue('SYN-401', { type: 'Incident', status: 'Done', priority: 'Highest' }),
  issue('SYN-402', { type: 'Incident', status: 'In Progress', priority: 'High' }),
  issue('SYN-403', { type: 'Problem', status: 'To Do', priority: 'Medium' }),
  issue('SYN-404', { type: 'Service Request', status: 'Done', priority: 'Low' }),
];
