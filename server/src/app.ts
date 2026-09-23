import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { startOfToday } from './utils/dates';
import routes from './routes';

export function createApp() {
  const app = express();

  // Trust the first upstream proxy (only relevant in production behind a
  // reverse proxy). Correct IP reporting feeds rate limiting and logging.
  app.set('trust proxy', env.nodeEnv === 'production' ? 1 : false);

  app.use(helmet());

  app.use(
    cors({
      origin: env.corsOrigin === '*' ? true : env.corsOrigin,
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '3mb' }));

  // Minimal request logger — method, path, status, duration.
  app.use((req, res, next) => {
    const startedAt = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - startedAt) / 1e6;
      console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms.toFixed(1)}ms)`);
    });
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        uptime: process.uptime(),
        env: env.nodeEnv,
        build: 'att-ist-fix-b01fd41',
        serverNowIso: new Date().toISOString(),
        serverTz: Intl.DateTimeFormat().resolvedOptions().timeZone,
        todayKeyIso: startOfToday().toISOString(),
      },
    });
  });

  app.use('/api', routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
