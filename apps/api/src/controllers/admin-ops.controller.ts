import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync';
import { getDashboardSummary } from '../services/dashboard.service';
import { getOperationalMetricsSnapshot } from '../services/metrics.service';
import {
  getVerificationCoverageReport,
  verifyCatalogEntity,
} from '../services/verification.service';

export const getAdminDashboardSummary = catchAsync(
  async (_req: Request, res: Response): Promise<void> => {
    const summary = await getDashboardSummary();
    res.status(httpStatus.OK).json(summary);
  },
);

export const verifyEntityRecord = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { entityType, entityId } = req.params as { entityType: 'Mall' | 'Shop'; entityId: string };
  const result = await verifyCatalogEntity({
    entityType,
    entityId,
    source: req.body.source,
    verifiedBy: req.body.verifiedBy,
    reviewDueAt: req.body.reviewDueAt,
    actor: req.user,
  });
  res.status(httpStatus.OK).json({
    msg: `${entityType} Verified`,
    data: result,
  });
});

export const getVerificationReport = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const city = typeof req.query.city === 'string' ? req.query.city : undefined;
    const report = await getVerificationCoverageReport({ city });
    res.status(httpStatus.OK).json(report);
  },
);

export const getOperationalMetrics = (_req: Request, res: Response): void => {
  res.status(httpStatus.OK).json(getOperationalMetricsSnapshot());
};
