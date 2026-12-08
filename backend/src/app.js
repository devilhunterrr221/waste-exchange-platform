import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { router } from './routes/index.js';

/** JSON API only. The frontend lives in its own project and calls this API over HTTP. */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  // Browsers on the configured frontend origin(s) may call the API with the session cookie.
  app.use(cors({ origin: env.clientOrigins, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  if (!env.isTest) app.use(morgan(env.isProduction ? 'combined' : 'dev'));

  app.get('/', (_req, res) => res.json({ name: 'Spare Plate API', health: '/api/health' }));
  app.use('/api', router);
  app.use(notFoundHandler);

  app.use(errorHandler);
  return app;
}
