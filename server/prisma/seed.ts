import bcrypt from 'bcrypt';
import { ReadingSlot } from '../src/generated/prisma/client.js';
import { db } from '../src/db.js';
import {
  dateKey,
  fromDateKey,
  previousMonth,
  today,
} from '../src/utils/dates.js';

async function seed() {
  const email = 'demo@sweety.test';
  const passwordHash = await bcrypt.hash('SweetyDemo!2026', 12);
  const user = await db.user.upsert({
    where: { email },
    update: {},
    create: { email, name: 'Avery Morgan', passwordHash },
  });

  const reference = today();
  const start = fromDateKey(previousMonth(reference).from);
  const dates = [reference, reference.slice(0, 7) + '-01'];
  for (const day of [3, 10, 18, 24]) {
    start.setUTCDate(day);
    dates.push(dateKey(start));
  }

  const values = [102, 141, 126, 133];
  const rows = [...new Set(dates)].flatMap((date, day) =>
    Object.values(ReadingSlot)
      .slice(0, day === 0 ? 3 : 4)
      .map((slot, index) => ({
        userId: user.id,
        date: fromDateKey(date),
        slot,
        value: values[index] + (day % 4) * 3,
      })),
  );
  const result = await db.glucoseReading.createMany({
    data: rows,
    skipDuplicates: true,
  });
  console.log('Demo account ready. Added ' + result.count + ' readings.');
}

seed()
  .catch((error) => {
    console.error('Seed failed.', error.code ?? error.name);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
