import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl)
  throw new Error(
    'Set TEST_DATABASE_URL to a dedicated database ending in _test and run its migrations first.',
  );

function databaseName(url: string) {
  return decodeURIComponent(new URL(url).pathname.slice(1));
}

if (
  !databaseName(testUrl).endsWith('_test') ||
  (process.env.DATABASE_URL &&
    databaseName(testUrl) === databaseName(process.env.DATABASE_URL))
) {
  throw new Error(
    'The test database must be separate from development and its name must end in _test.',
  );
}

process.env.DATABASE_URL = testUrl;
process.env.JWT_SECRET = 'isolated-sweety-test-key-0123456789';
process.env.APP_TIMEZONE = 'Asia/Kolkata';

let app: Express;
let db: typeof import('../src/db.js').db;
let date: string;
let token: string;
let otherToken: string;
const emails: string[] = [];
const password = 'Strong test password!';
const authorized = (jwt = token) => ({ Authorization: 'Bearer ' + jwt });
const defaultReading = {
  date: '2024-03-15',
  slot: 'MORNING_FASTING',
  value: 103,
};

async function register() {
  const email = randomUUID() + '@example.test';
  emails.push(email);
  const response = await request(app)
    .post('/api/auth/signup')
    .send({ name: 'Test Patient', email, password });
  expect(response.status).toBe(201);
  return { email, response };
}

async function login(email: string) {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email, password });
  expect(response.status).toBe(200);
  return response.body.data.token as string;
}

const create = (data: object = defaultReading, jwt = token) =>
  request(app).post('/api/readings').set(authorized(jwt)).send(data);

beforeAll(async () => {
  ({ app } = await import('../src/app.js'));
  ({ db } = await import('../src/db.js'));
  ({ today: date } = (await request(app).get('/api/meta')).body.data);
  token = await login((await register()).email);
  otherToken = await login((await register()).email);
}, 15000);

afterAll(async () => {
  if (db) {
    await db.user.deleteMany({ where: { email: { in: emails } } });
    await db.$disconnect();
  }
});

describe('authentication', () => {
  it('normalizes registration and stores a bcrypt hash without returning it', async () => {
    const email = randomUUID() + '@example.test';
    emails.push(email);
    const response = await request(app)
      .post('/api/auth/signup')
      .send({
        name: '  Test Patient  ',
        email: '  ' + email.toUpperCase() + '  ',
        password,
      });
    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({
      id: expect.any(String),
      email,
      name: 'Test Patient',
    });
    const user = await db.user.findUnique({ where: { email } });
    expect(user?.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(user?.passwordHash).not.toContain(password);
  });

  it('rejects a duplicate normalized email', async () => {
    const { email } = await register();
    const response = await request(app).post('/api/auth/signup').send({
      name: 'Another Patient',
      email: email.toUpperCase(),
      password,
    });
    expect(response.status).toBe(409);
    expect(response.body.error.field).toBe('email');
  });

  it('logs in with valid credentials', async () => {
    expect(await login(emails[0])).toEqual(expect.any(String));
  });

  it('rejects a wrong password', async () => {
    const result = await request(app)
      .post('/api/auth/login')
      .send({ email: emails[0], password: 'Wrong password' });
    expect(result.status).toBe(401);
    expect(result.body.error.message).toBe('Email or password is incorrect.');
  });

  it('protects both readings and reports', async () => {
    expect((await request(app).get('/api/readings')).status).toBe(401);
    expect(
      (
        await request(app)
          .get('/api/reports/daily?date=' + date)
          .set(authorized('invalid'))
      ).status,
    ).toBe(401);
  });
});

describe('readings', () => {
  it.each([
    [undefined, 'Please enter a glucose value.'],
    [39, 'Value must be between 40 and 600 mg/dl.'],
    [601, 'Value must be between 40 and 600 mg/dl.'],
    [100.5, 'Value must be a whole number between 40 and 600 mg/dl.'],
  ])('rejects invalid value %s', async (value, message) => {
    const result = await create({ ...defaultReading, value });
    expect(result.status).toBe(400);
    expect(result.body.error).toEqual({ message, field: 'value' });
  });

  it('rejects future dates in the configured timezone', async () => {
    const tomorrow = new Date(date + 'T00:00:00Z');
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const result = await create({
      ...defaultReading,
      date: tomorrow.toISOString().slice(0, 10),
    });
    expect(result.status).toBe(400);
    expect(result.body.error.message).toBe('Date cannot be in the future.');
  });

  it('rejects malformed dates and unsupported slots', async () => {
    expect(
      (await create({ ...defaultReading, date: '2026-02-29' })).status,
    ).toBe(400);
    expect((await create({ ...defaultReading, slot: 'SNACK' })).status).toBe(
      400,
    );
  });

  it('allows four slots, including inclusive value limits, and rejects a fifth', async () => {
    const day = '2024-04-02';
    const slots = [
      'MORNING_FASTING',
      'AFTER_BREAKFAST',
      'AFTER_LUNCH',
      'AFTER_DINNER',
    ];
    for (const [index, slot] of slots.entries()) {
      const value = index ? 600 : 40;
      const result = await create({ date: day, slot, value });
      expect(result.status).toBe(201);
      expect(result.body.data).toMatchObject({ date: day, slot, value });
    }
    const fifth = await create({ ...defaultReading, date: day });
    expect(fifth.status).toBe(409);
    expect(fifth.body.error.message).toBe(
      'You can add only 4 readings per day.',
    );
  });

  it('handles concurrent duplicate slots without creating duplicates', async () => {
    const body = { ...defaultReading, date: '2024-04-03', slot: 'AFTER_LUNCH' };
    const results = await Promise.all([create(body), create(body)]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(
      results.find((result) => result.status === 409)?.body.error.message,
    ).toBe('You already have an After lunch reading for this date.');
  });

  it('reads, validates edits, handles collisions, and deletes a reading', async () => {
    const { body } = await create({ ...defaultReading, date: '2024-04-04' });
    const path = '/api/readings/' + body.data.id;
    const load = () => request(app).get(path).set(authorized());
    const update = (data: object) =>
      request(app).put(path).set(authorized()).send(data);
    const edit = { date: '2024-04-05', slot: 'AFTER_DINNER', value: 145 };
    expect((await load()).body.data.value).toBe(103);
    expect((await update({ ...edit, value: 49.5 })).status).toBe(400);
    await create(edit);
    expect((await update(edit)).status).toBe(409);
    expect(
      (await update({ ...edit, slot: 'AFTER_LUNCH' })).body.data,
    ).toMatchObject({ value: 145, date: edit.date, slot: 'AFTER_LUNCH' });
    expect((await request(app).delete(path).set(authorized())).status).toBe(
      204,
    );
    expect((await load()).status).toBe(404);
  });

  it('paginates readings in reverse chronological order', async () => {
    for (const slot of ['MORNING_FASTING', 'AFTER_DINNER']) {
      expect(
        (await create({ ...defaultReading, date: '2024-04-08', slot })).status,
      ).toBe(201);
    }
    const list = (page: number, limit = 1) =>
      request(app)
        .get('/api/readings')
        .set(authorized())
        .query({ page, limit });
    const first = await list(1);
    const second = await list(2);
    expect(first.body.data).toMatchObject([
      { date: '2024-04-08', slot: 'AFTER_DINNER' },
    ]);
    expect(first.body.pagination).toEqual({ page: 1, limit: 1, hasNext: true });
    expect(second.body.data).toMatchObject([
      { date: '2024-04-08', slot: 'MORNING_FASTING' },
    ]);
    expect((await list(100)).body.pagination.hasNext).toBe(false);
    expect((await list(0)).status).toBe(400);
  });

  it('scopes list, reads, updates and deletes to the authenticated account', async () => {
    const created = await create({ ...defaultReading, date: '2024-04-06' });
    const path = '/api/readings/' + created.body.data.id;
    const headers = authorized(otherToken);
    expect(
      (await request(app).get('/api/readings').set(headers)).body.data,
    ).toEqual([]);
    expect((await request(app).get(path).set(headers)).status).toBe(404);
    expect(
      (await request(app).put(path).set(headers).send(defaultReading)).status,
    ).toBe(404);
    expect((await request(app).delete(path).set(headers)).status).toBe(404);
    expect((await request(app).get(path).set(authorized())).status).toBe(200);
  });
});

describe('reports', () => {
  beforeAll(async () => {
    const rows = [
      ['2024-01-31', 'MORNING_FASTING', 199],
      ['2024-02-01', 'MORNING_FASTING', 95],
      ['2024-02-29', 'MORNING_FASTING', 125],
      ['2024-03-01', 'MORNING_FASTING', 97],
      ['2024-03-15', 'MORNING_FASTING', 101],
      ['2024-03-15', 'AFTER_LUNCH', 144],
      ['2024-03-15', 'AFTER_DINNER', 150],
      ['2024-03-16', 'AFTER_DINNER', 250],
    ] as const;
    for (const [date, slot, value] of rows)
      expect((await create({ date, slot, value })).status).toBe(201);
    expect(
      (await create({ ...defaultReading, value: 400 }, otherToken)).status,
    ).toBe(201);
  });

  const report = (period: string, date = '2024-03-15', jwt = token) =>
    request(app)
      .get('/api/reports/' + period)
      .query({ date })
      .set(authorized(jwt));

  it('returns daily slots, count, highest, lowest and a one-decimal average', async () => {
    const result = await report('daily');
    expect(result.status).toBe(200);
    expect(result.body.data).toMatchObject({
      from: '2024-03-15',
      to: '2024-03-15',
      count: 3,
      highest: 150,
      lowest: 101,
      average: 131.7,
    });
    expect(
      result.body.data.readings.map(
        (reading: { slot: string }) => reading.slot,
      ),
    ).toEqual(['MORNING_FASTING', 'AFTER_LUNCH', 'AFTER_DINNER']);
  });

  it('uses inclusive month-to-date boundaries', async () => {
    expect((await report('month-to-date')).body.data).toEqual({
      from: '2024-03-01',
      to: '2024-03-15',
      count: 4,
      highest: 150,
      lowest: 97,
      average: 123,
    });
  });

  it('includes leap day in the previous month', async () => {
    expect((await report('monthly')).body.data).toEqual({
      from: '2024-02-01',
      to: '2024-02-29',
      count: 2,
      highest: 125,
      lowest: 95,
      average: 110,
    });
  });

  it('handles January and returns null statistics for empty periods', async () => {
    expect((await report('monthly', '2024-01-01')).body.data).toEqual({
      from: '2023-12-01',
      to: '2023-12-31',
      count: 0,
      highest: null,
      lowest: null,
      average: null,
    });
    expect((await report('daily', '2024-01-01')).body.data).toMatchObject({
      count: 0,
      readings: [],
      average: null,
    });
  });

  it('only aggregates readings from the authenticated user', async () => {
    expect(
      (await report('daily', '2024-03-15', otherToken)).body.data,
    ).toMatchObject({
      count: 1,
      highest: 400,
      lowest: 400,
      average: 400,
    });
  });
});
