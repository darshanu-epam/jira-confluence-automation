import { describe, expect, it } from 'vitest';
import { applicationConfigurationSchema } from './configuration.js';

const validConfiguration = {
  schemaVersion: 1,
  jira: {
    siteUrl: 'https://example.atlassian.net',
    accountIdentifier: 'SYN-ACCOUNT',
    projectKey: 'SYN',
    boardId: 101,
    productionMarker: 'Production',
    fieldIds: {
      priority: 'priority',
      status: 'status',
      storyPoints: 'customfield_1',
      assignee: 'assignee',
      sprint: 'customfield_2',
    },
    issueTypes: {
      incident: ['Incident'],
      problem: ['Problem'],
      serviceRequest: ['Service Request'],
      bug: ['Bug'],
      plannedWork: ['Story'],
    },
    priorityMap: { Highest: 'P1', High: 'P2', Medium: 'P3', Low: 'P4' },
    statusMap: { 'To Do': 'todo', 'In Progress': 'inProgress', Done: 'done' },
  },
  reporting: {
    timeZone: 'Asia/Kolkata',
    slaTargets: {
      responseMinutes: { P1: 60, P2: 240, P3: 480, P4: 960 },
      resolutionMinutes: { P1: 480, P2: 960, P3: 2880, P4: 5760 },
    },
    businessHours: { startHour: 9, endHour: 18, workingDays: [1, 2, 3, 4, 5] },
    ragThresholds: {
      slaGreenPercent: 95,
      slaAmberPercent: 90,
      sprintGreenDeviation: -10,
      sprintAmberDeviation: -20,
      raidGreenMax: 0,
      raidAmberMax: 2,
    },
  },
  confluence: { raidPageId: 'SYN-PAGE', columnMappings: { type: 'Type' } },
  workload: { retentionDays: 90 },
  retention: { reportDataMonths: 12, encryptedBackupDays: 30 },
  artifacts: { formats: ['powerpoint', 'metrics'], storageKeyPolicy: 'dated-relative' },
  operationalNotes: [],
};

describe('applicationConfigurationSchema', () => {
  it('accepts a complete non-secret configuration', () => {
    expect(applicationConfigurationSchema.safeParse(validConfiguration).success).toBe(true);
  });

  it('rejects any key that looks like a credential, even nested', () => {
    const withToken = {
      ...validConfiguration,
      jira: { ...validConfiguration.jira, apiToken: 'do-not-store' },
    };
    const result = applicationConfigurationSchema.safeParse(withToken);
    expect(result.success).toBe(false);
    expect(JSON.stringify(result)).not.toContain('do-not-store');
  });

  it('rejects unknown top-level keys', () => {
    expect(
      applicationConfigurationSchema.safeParse({ ...validConfiguration, extra: true }).success,
    ).toBe(false);
  });

  it('rejects business hours that end before they start', () => {
    const invalid = {
      ...validConfiguration,
      reporting: {
        ...validConfiguration.reporting,
        businessHours: { startHour: 18, endHour: 9, workingDays: [1] },
      },
    };
    expect(applicationConfigurationSchema.safeParse(invalid).success).toBe(false);
  });

  it('rejects a non-IST reporting time zone', () => {
    const invalid = {
      ...validConfiguration,
      reporting: { ...validConfiguration.reporting, timeZone: 'UTC' },
    };
    expect(applicationConfigurationSchema.safeParse(invalid).success).toBe(false);
  });
});
