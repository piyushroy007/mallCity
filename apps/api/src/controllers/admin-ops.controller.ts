import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync';
import { getDashboardSummary } from '../services/dashboard.service';

export const getAdminDashboardSummary = catchAsync(
  async (_req: Request, res: Response): Promise<void> => {
    const summary = await getDashboardSummary();
    res.status(httpStatus.OK).json(summary);
  },
);
