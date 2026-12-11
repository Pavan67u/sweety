import { Prisma, type GlucoseReading } from '../generated/prisma/client.js';
import { db } from '../db.js';
import { dateKey, fromDateKey } from '../utils/dates.js';
import { HttpError } from '../utils/http-error.js';
import type { Pagination, ReadingInput } from '../validators/requests.js';

const labels = {
  MORNING_FASTING: 'Morning (fasting)',
  AFTER_BREAKFAST: 'After breakfast',
  AFTER_LUNCH: 'After lunch',
  AFTER_DINNER: 'After dinner',
};

export function serializeReading({
  id,
  date,
  slot,
  value,
  createdAt,
  updatedAt,
}: GlucoseReading) {
  return { id, date: dateKey(date), slot, value, createdAt, updatedAt };
}

async function save(userId: string, input: ReadingInput, id?: string) {
  const data = { ...input, date: fromDateKey(input.date) };
  try {
    const reading = id
      ? await db.glucoseReading.update({ where: { id, userId }, data })
      : await db.glucoseReading.create({ data: { ...data, userId } });
    return serializeReading(reading);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025')
        throw new HttpError(404, 'Reading not found.');
      if (error.code === 'P2002') {
        const count = await db.glucoseReading.count({
          where: {
            userId,
            date: data.date,
            ...(id ? { id: { not: id } } : {}),
          },
        });
        const message =
          count >= 4
            ? 'You can add only 4 readings per day.'
            : 'You already have ' +
              (input.slot === 'MORNING_FASTING' ? 'a ' : 'an ') +
              labels[input.slot] +
              ' reading for this date.';
        throw new HttpError(409, message, 'slot');
      }
    }
    throw error;
  }
}

export const createReading = (userId: string, input: ReadingInput) =>
  save(userId, input);
export const updateReading = (
  userId: string,
  id: string,
  input: ReadingInput,
) => save(userId, input, id);

export async function listReadings(userId: string, pagination?: Pagination) {
  const rows = await db.glucoseReading.findMany({
    where: { userId },
    orderBy: [{ date: 'desc' }, { slot: 'desc' }],
    ...(pagination && {
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit + 1,
    }),
  });

  if (!pagination) return { data: rows.map(serializeReading) };
  return {
    data: rows.slice(0, pagination.limit).map(serializeReading),
    pagination: { ...pagination, hasNext: rows.length > pagination.limit },
  };
}

export async function getReading(userId: string, id: string) {
  const reading = await db.glucoseReading.findUnique({ where: { id, userId } });
  if (!reading) throw new HttpError(404, 'Reading not found.');
  return serializeReading(reading);
}

export async function deleteReading(userId: string, id: string) {
  const result = await db.glucoseReading.deleteMany({ where: { id, userId } });
  if (!result.count) throw new HttpError(404, 'Reading not found.');
}
