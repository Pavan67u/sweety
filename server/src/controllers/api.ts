import type { RequestHandler } from 'express';
import { config } from '../config.js';
import { today } from '../utils/dates.js';
import * as auth from '../services/auth.js';
import * as readings from '../services/readings.js';
import { report, type Period } from '../services/reports.js';
import {
  dateQuery,
  loginBody,
  paginationQuery,
  readingBody,
  readingId,
  signupBody,
} from '../validators/requests.js';

export const metadata: RequestHandler = (_req, res) => {
  res.json({ data: { today: today(), timezone: config.APP_TIMEZONE } });
};

export const signup: RequestHandler = async (req, res) => {
  const { name, email, password } = signupBody.parse(req.body ?? {});
  res.status(201).json({ data: await auth.signup(name, email, password) });
};

export const login: RequestHandler = async (req, res) => {
  const { email, password } = loginBody.parse(req.body ?? {});
  res.json({ data: await auth.login(email, password) });
};

export const listReadings: RequestHandler = async (req, res) => {
  const pagination =
    req.query.page !== undefined || req.query.limit !== undefined
      ? paginationQuery.parse(req.query)
      : undefined;
  res.json(await readings.listReadings(res.locals.userId, pagination));
};

export const createReading: RequestHandler = async (req, res) => {
  res.status(201).json({
    data: await readings.createReading(
      res.locals.userId,
      readingBody.parse(req.body ?? {}),
    ),
  });
};

export const getReading: RequestHandler = async (req, res) => {
  res.json({
    data: await readings.getReading(
      res.locals.userId,
      readingId.parse(req.params.id),
    ),
  });
};

export const updateReading: RequestHandler = async (req, res) => {
  const id = readingId.parse(req.params.id);
  res.json({
    data: await readings.updateReading(
      res.locals.userId,
      id,
      readingBody.parse(req.body ?? {}),
    ),
  });
};

export const deleteReading: RequestHandler = async (req, res) => {
  await readings.deleteReading(
    res.locals.userId,
    readingId.parse(req.params.id),
  );
  res.status(204).end();
};

export const getReport =
  (period: Period): RequestHandler =>
  async (req, res) => {
    const { date } = dateQuery.parse(req.query);
    res.json({ data: await report(res.locals.userId, period, date) });
  };
