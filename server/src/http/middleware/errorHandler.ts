import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../../domain/errors';
import { env } from '../../config/env';

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ error: `No route matches ${req.method} ${req.originalUrl}` });
}

/** Single place where every error becomes a JSON response. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message, code: err.code });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  // Prisma "record not found" style errors map to 404 where possible.
  const anyErr = err as { code?: string; message?: string };
  if (anyErr?.code === 'P2025') {
    return res.status(404).json({ error: 'Resource not found' });
  }
  if (anyErr?.code === 'P2002') {
    return res.status(409).json({ error: 'A record with these details already exists' });
  }

  if (!env.isProd) console.error('Unhandled error:', err);
  return res.status(500).json({ error: 'Something went wrong on our side' });
}
