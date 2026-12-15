import express, { Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import path from 'path';
import { config } from './configs/env.config';
import { logger } from './configs/logger';
import apiRouter from './routers';
import seoRouter from './routers/seo.router';
import { observabilityMiddleware } from './middlewares/observability.middleware';
import { notFound, errorHandler } from './middlewares/error.middleware';

const app: Express = express();

// Trust reverse-proxy forwarded protocol/IP headers (required for Secure cookies behind TLS proxy)
app.set('trust proxy', 1);

// Security HTTP headers
app.use(helmet({
  crossOriginResourcePolicy: false,
}));

// Correlation request IDs & HTTP telemetry
app.use(observabilityMiddleware);

// Request logging via Winston
app.use(
  morgan(config.isDev ? 'dev' : 'combined', {
    stream: { write: (message: string) => logger.info(message.trim()) },
  })
);

// Body parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS configuration
app.use(
  cors({
    origin: [config.clientOrigin, 'http://localhost:4200', 'http://localhost:3000'],
    credentials: true,
  })
);

// Serve configured object storage local media + legacy /uploads fallback across restarts
app.use('/uploads', express.static(path.resolve(config.storage.localDir)));
const legacyUploadsDir = path.resolve(process.cwd(), 'uploads');
if (path.resolve(config.storage.localDir) !== legacyUploadsDir) {
  app.use('/uploads', express.static(legacyUploadsDir));
}

// Mount API routes
app.use('/api', apiRouter);

// Mount SSR SEO routes, sitemap, robots, and canonical redirects
app.use('/', seoRouter);

// Root health check endpoint
app.get('/', (req, res) => {
  res.json({
    service: 'MallCity API',
    status: 'online',
    version: '1.0.0',
    environment: config.env,
  });
});

// Handle 404
app.use(notFound);

// Central error handler
app.use(errorHandler);

export default app;
