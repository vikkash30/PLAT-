import cors from 'cors';
import express, { type Express } from 'express';
import morgan from 'morgan';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './http/middleware/errorHandler';
import { UPLOAD_PATH } from './http/middleware/upload';
import apiRoutes from './http/routes';

export function createApp(): Express {
  const app = express();

  app.use(
    cors({
      origin: env.clientOrigins,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  if (!env.isProd) app.use(morgan('dev'));

  // Serve uploaded menu images.
  app.use('/uploads', express.static(UPLOAD_PATH, { maxAge: '1h' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'smart-restaurant-server', time: new Date().toISOString() });
  });

  app.use('/api', apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
