import { z } from 'zod';

const SECRET_LIKE_KEY = /(token|password|secret|credential|apikey|api_key|private)/i;

const nonEmpty = z.string().trim().min(1).max(200);

const SLA_TARGET_MINUTES = z
  .number()
  .int()
  .positive()
  .max(60 * 24 * 30);

export const applicationConfigurationSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    jira: z.strictObject({
      siteUrl: z.url({ protocol: /^https$/ }),
      accountIdentifier: nonEmpty,
      projectKey: nonEmpty,
      boardId: z.number().int().positive(),
      productionMarker: nonEmpty,
      fieldIds: z.strictObject({
        priority: nonEmpty,
        status: nonEmpty,
        storyPoints: nonEmpty,
        assignee: nonEmpty,
        sprint: nonEmpty,
      }),
      // Issue types are grouped by the reporting category they belong to.
      issueTypes: z.strictObject({
        incident: z.array(nonEmpty).min(1).max(20),
        problem: z.array(nonEmpty).min(1).max(20),
        serviceRequest: z.array(nonEmpty).min(1).max(20),
        bug: z.array(nonEmpty).max(20),
        plannedWork: z.array(nonEmpty).max(20),
      }),
      // Each Jira priority name maps to a normalized priority. Unlisted names stay unmapped.
      priorityMap: z.record(nonEmpty, z.enum(['P1', 'P2', 'P3', 'P4'])),
      // Each Jira status name maps to a normalized status group.
      statusMap: z.record(nonEmpty, z.enum(['todo', 'inProgress', 'waiting', 'blocked', 'done'])),
    }),
    reporting: z.strictObject({
      timeZone: z.literal('Asia/Kolkata'),
      slaTargets: z.strictObject({
        responseMinutes: z.strictObject({
          P1: SLA_TARGET_MINUTES,
          P2: SLA_TARGET_MINUTES,
          P3: SLA_TARGET_MINUTES,
          P4: SLA_TARGET_MINUTES,
        }),
        resolutionMinutes: z.strictObject({
          P1: SLA_TARGET_MINUTES,
          P2: SLA_TARGET_MINUTES,
          P3: SLA_TARGET_MINUTES,
          P4: SLA_TARGET_MINUTES,
        }),
      }),
      businessHours: z.strictObject({
        startHour: z.number().int().min(0).max(23),
        endHour: z.number().int().min(1).max(24),
        workingDays: z.array(z.number().int().min(1).max(7)).min(1).max(7),
      }),
      ragThresholds: z.strictObject({
        slaGreenPercent: z.number().min(0).max(100),
        slaAmberPercent: z.number().min(0).max(100),
        sprintGreenDeviation: z.number(),
        sprintAmberDeviation: z.number(),
        raidGreenMax: z.number().int().min(0),
        raidAmberMax: z.number().int().min(0),
      }),
    }),
    confluence: z.strictObject({
      raidPageId: nonEmpty,
      columnMappings: z.record(z.string().min(1).max(64), nonEmpty),
    }),
    workload: z.strictObject({
      retentionDays: z.literal(90),
    }),
    retention: z.strictObject({
      reportDataMonths: z.literal(12),
      encryptedBackupDays: z.literal(30),
    }),
    artifacts: z.strictObject({
      formats: z
        .array(z.enum(['powerpoint', 'metrics']))
        .min(1)
        .max(2),
      storageKeyPolicy: z.literal('dated-relative'),
    }),
    operationalNotes: z.array(z.string().max(2000)).max(50),
  })
  .superRefine((config, context) => {
    for (const key of collectKeys(config)) {
      if (SECRET_LIKE_KEY.test(key)) {
        context.addIssue({
          code: 'custom',
          message: `Configuration key "${key}" looks like a secret and cannot be stored`,
          path: [key],
        });
      }
    }
    if (config.reporting.businessHours.endHour <= config.reporting.businessHours.startHour) {
      context.addIssue({
        code: 'custom',
        message: 'Business hours must end after they start',
        path: ['reporting', 'businessHours', 'endHour'],
      });
    }
    if (
      config.reporting.ragThresholds.slaAmberPercent >=
      config.reporting.ragThresholds.slaGreenPercent
    ) {
      context.addIssue({
        code: 'custom',
        message: 'SLA amber threshold must be below the green threshold',
        path: ['reporting', 'ragThresholds', 'slaAmberPercent'],
      });
    }
  });

export type ApplicationConfiguration = z.infer<typeof applicationConfigurationSchema>;

const collectKeys = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.flatMap(collectKeys);
  }
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, nested]) => [key, ...collectKeys(nested)]);
  }
  return [];
};
