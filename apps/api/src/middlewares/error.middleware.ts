import { Request, Response, NextFunction } from 'express';
import httpStatus from 'http-status';
import { ApiErrorDTO } from '@mallcity/shared';
import { config } from '../configs/env.config';
import { ApiError } from '../utils/ApiError';
import { logger } from '../configs/logger';

import multer from 'multer';

export const notFound = (req: Request, res: Response, next: NextFunction): void => {
  next(new ApiError(httpStatus.NOT_FOUND, `Resource not found at ${req.originalUrl}`));
};

export const errorHandler = (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
  let statusCode: number = httpStatus.INTERNAL_SERVER_ERROR;
  let message = 'Internal Server Error';
  const stack = err instanceof Error ? err.stack : undefined;

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      statusCode = httpStatus.REQUEST_ENTITY_TOO_LARGE;
      message = 'Uploaded image exceeds the 15MB file size limit. Please upload a smaller image.';
    } else {
      statusCode = httpStatus.BAD_REQUEST;
      message = `Upload error: ${err.message}`;
    }
  } else if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err instanceof Error) {
    const withStatus = err as Error & { statusCode?: number };
    statusCode =
      withStatus.statusCode ||
      (err.name === 'ValidationError' ? httpStatus.BAD_REQUEST : httpStatus.INTERNAL_SERVER_ERROR);
    message =
      err.message ||
      String(httpStatus[statusCode as keyof typeof httpStatus] || 'Internal Server Error');
  }

  const response: ApiErrorDTO = {
    success: false,
    statusCode,
    message,
    ...(config.isDev && stack ? { stack } : {}),
  };

  if (config.isDev) {
    logger.error(`[Error] ${statusCode} - ${message} - ${req.originalUrl} - ${req.method} - ${stack ?? ''}`);
  } else {
    logger.error(`[Error] ${statusCode} - ${message} - ${req.originalUrl} - ${req.method}`);
  }

  res.status(statusCode).json(response);
};
