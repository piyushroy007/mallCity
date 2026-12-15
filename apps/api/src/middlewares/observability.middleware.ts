import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { recordHttpRequestMetric } from '../services/metrics.service';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

export const observabilityMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const incomingId = req.get('x-request-id')?.trim();
  const requestId =
    incomingId && /^[A-Za-z0-9._-]{4,64}$/.test(incomingId) ? incomingId : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    const durationNs = Number(process.hrtime.bigint() - startedAt);
    const latencyMs = durationNs / 1_000_000;
    if (req.originalUrl.startsWith('/api/')) {
      recordHttpRequestMetric(res.statusCode, latencyMs);
    }
  });

  next();
};
