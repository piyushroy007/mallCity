import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import httpStatus from 'http-status';
import { config } from '../configs/env.config';
import { ApiError } from '../utils/ApiError';
import { JwtPayload, UserRole } from '@mallcity/shared';
import { logger } from '../configs/logger';
import {
  isSessionPayloadRevoked,
  isTrustedRequestOrigin,
  parseCookieHeader,
} from '../services/session.service';

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export const verifyToken = (req: Request, _res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  let token =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1]?.trim() : '';

  if (!token) {
    const cookies = parseCookieHeader(req.headers.cookie);
    token = cookies.mc_access || '';
  }

  if (!token) {
    return next(new ApiError(httpStatus.UNAUTHORIZED, 'Authentication token required'));
  }

  try {
    const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;
    if (decoded.tokenType === 'refresh') {
      return next(new ApiError(httpStatus.UNAUTHORIZED, 'Invalid access token type'));
    }
    if (isSessionPayloadRevoked(decoded)) {
      return next(new ApiError(httpStatus.UNAUTHORIZED, 'Session token has been revoked'));
    }
    req.user = decoded;
    next();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.warn(`Failed token verification: ${message}`);
    return next(new ApiError(httpStatus.UNAUTHORIZED, 'Invalid or expired token'));
  }
};

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new ApiError(httpStatus.UNAUTHORIZED, 'User authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      logger.warn(
        `Access denied for user ${req.user.email} with role '${req.user.role}'. Required: [${allowedRoles.join(', ')}]`,
      );
      return next(
        new ApiError(httpStatus.FORBIDDEN, 'Forbidden: Insufficient privileges to perform this action'),
      );
    }

    next();
  };
};

export const requireTrustedOrigin = (req: Request, _res: Response, next: NextFunction): void => {
  const hostHeader = req.get('host');
  const hostOrigin = hostHeader ? `${req.protocol}://${hostHeader}` : '';
  const allowedOrigins = [
    config.clientOrigin,
    'http://localhost:4200',
    'http://127.0.0.1:4200',
    'http://localhost:3000',
    ...(hostOrigin ? [hostOrigin] : []),
  ];

  const origin = req.get('origin');
  const referer = req.get('referer');

  if (!isTrustedRequestOrigin(origin, referer, allowedOrigins)) {
    logger.warn(`Blocked untrusted cross-site session request from origin=${origin || referer}`);
    return next(new ApiError(httpStatus.FORBIDDEN, 'Untrusted request origin'));
  }

  next();
};
