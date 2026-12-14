import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync';
import { listAuditLogs } from '../services/audit-log.service';

export const getAuditLogs = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { entityType, entityId, action, q, limit } = req.query;
  const result = await listAuditLogs({
    entityType: typeof entityType === 'string' ? entityType : undefined,
    entityId: typeof entityId === 'string' ? entityId : undefined,
    action: typeof action === 'string' ? action : undefined,
    q: typeof q === 'string' ? q : undefined,
    limit: typeof limit === 'string' || typeof limit === 'number' ? limit : undefined,
  });

  res.status(httpStatus.OK).json(result);
});
