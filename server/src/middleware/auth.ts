import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError } from '../utils/http-error.js';
import { readingId } from '../validators/requests.js';

export const authenticate: RequestHandler = (req, res, next) => {
  const match = /^Bearer (\S+)$/i.exec(req.header('authorization') ?? '');
  if (match) {
    try {
      const payload = jwt.verify(match[1], config.JWT_SECRET, {
        algorithms: ['HS256'],
        issuer: 'sweety',
      });
      if (
        typeof payload !== 'string' &&
        readingId.safeParse(payload.sub).success
      ) {
        res.locals.userId = payload.sub;
        next();
        return;
      }
    } catch {
      // Missing, expired and invalid credentials share the same response.
    }
  }
  next(new HttpError(401, 'Please log in to continue.'));
};
