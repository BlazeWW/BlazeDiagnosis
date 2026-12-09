import { z } from 'zod';

const optionalEmail = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().email().optional(),
);

const optionalInteger = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.coerce.number().int().optional(),
);

export const customerIntakeCustomerSchema = z
  .object({
    address: z.string().optional(),
    companyName: z.string().optional(),
    email: optionalEmail,
    firstName: z.string().trim().min(1, 'First name is required'),
    lastName: z.string().trim().min(1, 'Last name is required'),
    notes: z.string().optional(),
    phone: z.string().trim().optional(),
    preferredContactMethod: z.enum(['email', 'phone', 'whatsapp', '']).optional(),
  })
  .refine((value) => Boolean(value.email || value.phone), {
    message: 'Enter an email or phone number.',
    path: ['phone'],
  });

export const customerIntakeVehicleSchema = z.object({
    color: z.string().optional(),
    engineDetails: z.string().optional(),
    fuelType: z.string().optional(),
    make: z.string().trim().min(1, 'Make is required'),
    mileage: optionalInteger.pipe(z.number().nonnegative().optional()),
    model: z.string().trim().min(1, 'Model is required'),
    notes: z.string().optional(),
    registrationNumber: z.string().trim().min(1, 'Registration number is required'),
    transmission: z.string().optional(),
    vin: z.union([z.literal(''), z.string().length(17, 'VIN must be exactly 17 characters.')]).optional(),
    year: optionalInteger.pipe(z.number().min(1900).max(2100).optional()),
  });

export const customerVehicleIntakeSchema = z.object({
  customer: customerIntakeCustomerSchema,
  vehicle: customerIntakeVehicleSchema,
});

export type CustomerVehicleIntakeInput = z.infer<typeof customerVehicleIntakeSchema>;

