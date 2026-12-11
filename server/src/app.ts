import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import { api } from './routes/api.js';
import { handleError } from './middleware/errors.js';
import { HttpError } from './utils/http-error.js';

export const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: config.CLIENT_URL }));
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use(express.json({ limit: '16kb' }));
app.use('/api', api);
app.use((_req, _res, next) => next(new HttpError(404, 'Endpoint not found.')));
app.use(handleError);
