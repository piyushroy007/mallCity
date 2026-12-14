import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { ApiError } from '../utils/ApiError';
import { catchAsync } from '../utils/catchAsync';
import { logger } from '../configs/logger';
import {
  getUserProfile,
  listAllUsers,
  loginUser,
  registerUser,
} from '../services/auth.service';

export const register = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const response = await registerUser(req.body);
  logger.info(`User registered successfully: ${response.user.email} (${response.user.role})`);
  res.status(httpStatus.CREATED).json(response);
});

export const login = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const response = await loginUser(req.body);
  logger.info(`User logged in: ${response.user.email} (${response.user.role})`);
  res.status(httpStatus.OK).json(response);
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
