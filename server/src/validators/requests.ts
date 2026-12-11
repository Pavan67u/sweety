import { ReadingSlot } from '../generated/prisma/client.js';
import { z } from 'zod';
import { today } from '../utils/dates.js';

const email = z
  .string({ error: 'Please enter your email.' })
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ error: 'Please enter a valid email.' }));
const password = z
  .string({ error: 'Please enter your password.' })
  .min(1, 'Please enter your password.')
  .refine(
    (value) => Buffer.byteLength(value) <= 72,
    'Password must be at most 72 bytes.',
  );

export const loginBody = z.object({ email, password });
export const signupBody = loginBody.extend({
  name: z
    .string({ error: 'Please enter your name.' })
    .trim()
    .min(1, 'Please enter your name.')
    .max(100, 'Use 100 characters or fewer.'),
  password: password.refine(
    (value) => value.trim().length >= 8,
    'Use at least 8 characters.',
  ),
});

const date = z.iso
  .date({ error: 'Please enter a valid date (YYYY-MM-DD).' })
  .refine(
    (value) => value >= '0002-01-01',
    'Please enter a date in year 0002 or later.',
  )
  .refine((value) => value <= today(), 'Date cannot be in the future.');

export const dateQuery = z.object({ date });
export const readingId = z.uuid({ error: 'Invalid reading ID.' });
export const readingBody = z.object({
  date,
  slot: z.enum(ReadingSlot, { error: 'Please select a valid time slot.' }),
  value: z.preprocess(
    (value) =>
      value === undefined || value === null || value === '' ? undefined : value,
    z
      .number({
        error: (issue) =>
          issue.input === undefined
            ? 'Please enter a glucose value.'
            : 'Value must be between 40 and 600 mg/dl.',
      })
      .int('Value must be a whole number between 40 and 600 mg/dl.')
      .min(40, 'Value must be between 40 and 600 mg/dl.')
      .max(600, 'Value must be between 40 and 600 mg/dl.'),
  ),
});

export type ReadingInput = z.infer<typeof readingBody>;

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type Pagination = z.infer<typeof paginationQuery>;
