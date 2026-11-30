import { z } from 'zod';

export const reportRunIdSchema = z.uuid();
export const artifactIdSchema = z.uuid();

export const sourceModeSchema = z.enum(['live', 'mock']);

export const asOfSchema = z.iso.datetime({ offset: true });

export const listReportRunsQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().min(1).max(256).optional(),
});

export const createReportRunSchema = z.strictObject({
  sourceMode: sourceModeSchema,
  asOf: asOfSchema.optional(),
});

export const regenerateReportRunSchema = z.strictObject({
  sourceMode: sourceModeSchema.optional(),
  asOf: asOfSchema.optional(),
});

export const commentarySchema = z.strictObject({
  highlights: z.array(z.string().max(2000)).max(20),
  nextSteps: z.array(z.string().max(2000)).max(20),
});

export const sessionCredentialSchema = z.strictObject({
  credential: z.string().min(1).max(512),
});

export type CreateReportRunInput = z.infer<typeof createReportRunSchema>;
export type ListReportRunsQuery = z.infer<typeof listReportRunsQuerySchema>;
export type CommentaryInput = z.infer<typeof commentarySchema>;
