import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { recordClientLog } from '../services/log.service';
import { recordAnalyticsEvent } from '../services/metrics.service';

export const ingestLog = (req: Request, res: Response): void => {
  const { level, message, timestamp } = req.body;
  const result = recordClientLog({
    level: typeof level === 'string' ? level : undefined,
    message: typeof message === 'string' ? message : String(message ?? ''),
    timestamp: typeof timestamp === 'string' ? timestamp : undefined,
  });
  res.status(httpStatus.OK).json(result);
};

export const ingestAnalyticsEvent = (req: Request, res: Response): void => {
  recordAnalyticsEvent(req.body);
  res.status(httpStatus.ACCEPTED).json({ accepted: true });
};
