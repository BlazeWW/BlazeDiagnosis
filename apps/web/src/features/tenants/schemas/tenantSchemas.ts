import { z } from 'zod';

export const tenantCreateSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  legalName: z.string().trim().max(200).optional(),
});

export const tenantLifecycleSchema = z.object({
  action: z.enum(['activate', 'suspend']),
});