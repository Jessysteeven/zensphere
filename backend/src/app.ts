import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import routes from './routes';

export function createApp() {
  const app = express();

  // Trust the first upstream proxy (only relevant in production behind a
  // reverse proxy). Correct IP reporting feeds rate limiting and logging.
  app.set('trust proxy', env.nodeEnv === 'production' ? 1 : false);

  app.use(helmet());

  // CORS_ORIGIN may be a single origin or a comma-separated allowlist
  // (e.g. "https://app.example.com,http://localhost:3200"). Resolve the
  // request's origin against the list and echo back only that match — a
  // combined "a,b" value in Access-Control-Allow-Origin is rejected by browsers.
  const allowedOrigins =
    env.corsOrigin === '*'
      ? null
      : env.corsOrigin.split(',').map((o) => o.trim()).filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!allowedOrigins) return callback(null, true);
        // Same-origin / non-browser requests have no Origin header.
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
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
      },
    });
  });

  app.use('/api', routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
