import { db } from '../db.js';
import { fromDateKey, previousMonth } from '../utils/dates.js';
import { serializeReading } from './readings.js';

export type Period = 'daily' | 'month-to-date' | 'monthly';

export async function report(userId: string, period: Period, date: string) {
  const range =
    period === 'monthly'
      ? previousMonth(date)
      : {
          from: period === 'month-to-date' ? date.slice(0, 7) + '-01' : date,
          to: date,
        };
  const where = {
    userId,
    date: { gte: fromDateKey(range.from), lte: fromDateKey(range.to) },
  };

  if (period === 'daily') {
    const rows = await db.glucoseReading.findMany({
      where,
      orderBy: { slot: 'asc' },
    });
    const values = rows.map((reading) => reading.value);
    return {
      ...range,
      count: values.length,
      highest: values.length ? Math.max(...values) : null,
      lowest: values.length ? Math.min(...values) : null,
      average: values.length
        ? round(values.reduce((sum, value) => sum + value, 0) / values.length)
        : null,
      readings: rows.map(serializeReading),
    };
  }

  const stats = await db.glucoseReading.aggregate({
    where,
    _count: true,
    _min: { value: true },
    _max: { value: true },
    _avg: { value: true },
  });
  return {
    ...range,
    count: stats._count,
    highest: stats._max.value,
    lowest: stats._min.value,
    average: stats._avg.value === null ? null : round(stats._avg.value),
  };
}

const round = (value: number) => Math.round(value * 10) / 10;
