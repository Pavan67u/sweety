export const slots = [
  { key: 'MORNING_FASTING', label: 'Morning (fasting)' },
  { key: 'AFTER_BREAKFAST', label: 'After breakfast' },
  { key: 'AFTER_LUNCH', label: 'After lunch' },
  { key: 'AFTER_DINNER', label: 'After dinner' },
] as const;

export type Slot = (typeof slots)[number]['key'];
export type ReadingInput = { date: string; slot: Slot; value: number };
export type Reading = ReadingInput & {
  id: string;
  createdAt: string;
  updatedAt: string;
};
export type Period = 'daily' | 'month-to-date' | 'monthly';
export type Report = {
  from: string;
  to: string;
  count: number;
  highest: number | null;
  lowest: number | null;
  average: number | null;
};
export type DailyReport = Report & { readings: Reading[] };
export type User = { id: string; name: string; email: string };
export type Session = { user: User; token: string };

export function displayDate(date: string, full = false) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: full ? 'long' : 'short',
    year: 'numeric',
    ...(full ? { weekday: 'long' } : {}),
  }).format(new Date(date + 'T00:00:00Z'));
}
