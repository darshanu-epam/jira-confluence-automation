import type { ApplicationConfiguration } from '@jira-confluence-automation/shared';

// Explicit field selection for collection: only the fields the calculations need, all taken from
// configuration so no Jira field ID is hard-coded.
export const searchFieldsFor = (jira: ApplicationConfiguration['jira']): string[] =>
  Array.from(
    new Set([
      'issuetype',
      'priority',
      'status',
      'created',
      'resolutiondate',
      'assignee',
      jira.fieldIds.sprint,
      jira.fieldIds.storyPoints,
    ]),
  );
