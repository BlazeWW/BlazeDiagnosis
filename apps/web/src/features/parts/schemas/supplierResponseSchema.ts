import { z } from 'zod';

const availabilityEnum = z.enum(['available', 'partial', 'unavailable']);

const positiveQuantity = z.union([z.string(), z.number()]).transform((value) => {
  const num = typeof value === 'number' ? value : Number(value);
  return num;
}).refine((n) => Number.isFinite(n) && n > 0, {
  message: 'Quantity must be greater than zero.',
});

const nonNegativeAmount = z.union([z.string().trim().min(1), z.number()]).transform((value) => {
  const num = typeof value === 'number' ? value : Number(value);
  return num;
}).refine((n) =>
  Number.isFinite(n) && n >= 0 && n <= 9_999_999_999.99 &&
  Math.abs(n * 100 - Math.round(n * 100)) < 0.000001,
{
  message: 'Amount must be non-negative with at most two decimal places.',
});

const futureEta = z.string().datetime().refine(
  (value) => new Date(value).getTime() > Date.now(),
  { message: 'ETA must be in the future.' },
);

export const createSupplierResponseSchema = z.object({
  deliveryFee: nonNegativeAmount.optional(),
  eta: futureEta.optional(),
  items: z
    .array(
      z.object({
        availability: availabilityEnum.default('available'),
        brand: z.string().optional(),
        partId: z.string().uuid(),
        partName: z.string().min(1, 'Part name is required.'),
        partNumber: z.string().optional(),
        quantityAvailable: positiveQuantity,
        unitPrice: nonNegativeAmount,
      }),
    )
    .min(1)
    .refine((items) => new Set(items.map((item) => item.partId)).size === items.length, {
      message: 'Each requested item may appear only once.',
    }),
  partsRequestId: z.string().uuid(),
  subtotal: nonNegativeAmount.default(0),
  supplierId: z.string().uuid(),
  tax: nonNegativeAmount.default(0),
  total: nonNegativeAmount.default(0),
});

export type CreateSupplierResponseSchemaInput = z.infer<
  typeof createSupplierResponseSchema
>;

