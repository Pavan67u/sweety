import { Prisma } from '@prisma/client';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../utils/http-error.js';

export const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) {
    res
      .status(error.status)
      .json({ error: { message: error.message, field: error.field } });
  } else if (error instanceof ZodError) {
    const [issue] = error.issues;
    res
      .status(400)
      .json({ error: { message: issue.message, field: issue.path[0] } });
  } else if (error.type === 'entity.parse.failed') {
    res
      .status(400)
      .json({ error: { message: 'Request body must be valid JSON.' } });
  } else if (error.type === 'entity.too.large') {
    res.status(413).json({ error: { message: 'Request body is too large.' } });
  } else if (
    error instanceof Prisma.PrismaClientInitializationError ||
    ['P1001', 'P1002', 'P1017', 'P2024'].includes(error.code)
  ) {
    console.error('Database unavailable', error.code);
    res
      .status(503)
      .json({
        error: {
          message: 'Database temporarily unavailable. Please try again.',
        },
      });
  } else {
    console.error('Unexpected API error', error.name, error.code);
    res
      .status(500)
      .json({ error: { message: 'Something went wrong. Please try again.' } });
  }
};
