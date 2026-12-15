import { Request, Response } from 'express';
import httpStatus from 'http-status';
import mongoose from 'mongoose';

export const getHealth = (_req: Request, res: Response): void => {
  res.status(httpStatus.OK).json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    service: 'mallcity-api',
  });
};

export const getReadiness = (_req: Request, res: Response): void => {
  const isDbConnected = mongoose.connection.readyState === 1;
  res.status(isDbConnected ? httpStatus.OK : httpStatus.SERVICE_UNAVAILABLE).json({
    status: isDbConnected ? 'ready' : 'degraded',
    db: isDbConnected ? 'connected' : 'disconnected',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    service: 'mallcity-api',
  });
};
