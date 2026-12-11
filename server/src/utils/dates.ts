import { config } from '../config.js';

export const dateKey = (date: Date) => date.toISOString().slice(0, 10);
export const fromDateKey = (date: string) => new Date(date + 'T00:00:00.000Z');

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: config.APP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export const today = () => formatter.format(new Date());

export function previousMonth(date: string) {
  const end = fromDateKey(date.slice(0, 7) + '-01');
  end.setUTCDate(0);
  return { from: dateKey(end).slice(0, 7) + '-01', to: dateKey(end) };
}
