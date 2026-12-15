import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { config } from '../configs/env.config';
import { ApiError } from '../utils/ApiError';
import { catchAsync } from '../utils/catchAsync';
import { logger } from '../configs/logger';
import { parseCookieHeader } from '../services/session.service';
import {
  getUserProfile,
  listAllUsers,
  loginUser,
  logoutUserSession,
  refreshAuthSession,
  registerUser,
} from '../services/auth.service';

function attachRefreshCookie(res: Response, refreshToken: string): void {
  res.cookie(config.jwt.refreshCookieName, refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(config.jwt.refreshCookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/api/v1/auth',
  });
}

export const register = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { refreshToken, ...response } = await registerUser(req.body);
  attachRefreshCookie(res, refreshToken);
  logger.info(`User registered successfully: ${response.user.email} (${response.user.role})`);
  res.status(httpStatus.CREATED).json(response);
});

export const login = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { refreshToken, ...response } = await loginUser(req.body);
  attachRefreshCookie(res, refreshToken);
  logger.info(`User logged in: ${response.user.email} (${response.user.role})`);
  res.status(httpStatus.OK).json(response);
});

export const refresh = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[config.jwt.refreshCookieName] || '';
  const { refreshToken, ...response } = await refreshAuthSession(cookieToken);
  attachRefreshCookie(res, refreshToken);
  res.status(httpStatus.OK).json(response);
});

export const logout = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const authHeader = req.headers.authorization;
  const accessToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1]?.trim() : undefined;
  const cookies = parseCookieHeader(req.headers.cookie);
  const refreshToken = cookies[config.jwt.refreshCookieName];

  await logoutUserSession(accessToken, refreshToken);
  clearRefreshCookie(res);
  res.status(httpStatus.OK).json({ message: 'Logged out successfully' });
});

export const getMe = catchAsync(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Not authenticated');
  }
  const user = await getUserProfile(req.user.userId);
  res.status(httpStatus.OK).json(user);
});

export const getAllUsers = catchAsync(async (_req: Request, res: Response): Promise<void> => {
  const payload = await listAllUsers();
  res.status(httpStatus.OK).json(payload);
});
