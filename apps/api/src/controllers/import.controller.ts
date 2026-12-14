import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { ApiError } from '../utils/ApiError';
import { catchAsync } from '../utils/catchAsync';
import {
  commitMallOutletImport,
  generateMallImportTemplate,
  parseImportFileBuffer,
  previewMallOutletImport,
} from '../services/import.service';

export const downloadMallImportTemplate = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const format = req.query.format === 'csv' ? 'csv' : 'xlsx';
    const result = await generateMallImportTemplate(req.params.mallId, format);
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.status(httpStatus.OK).send(result.buffer);
  },
);

export const previewMallImport = catchAsync(async (req: Request, res: Response): Promise<void> => {
  if (!req.file) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Please upload a .csv or .xlsx spreadsheet file');
  }
  const rows = await parseImportFileBuffer(req.file.buffer, req.file.originalname);
  const preview = await previewMallOutletImport(req.params.mallId, rows);
  res.status(httpStatus.OK).json(preview);
});

export const commitMallImport = catchAsync(async (req: Request, res: Response): Promise<void> => {
  if (!req.file) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Please upload a .csv or .xlsx spreadsheet file');
  }
  const rows = await parseImportFileBuffer(req.file.buffer, req.file.originalname);
  const summary = await commitMallOutletImport(req.params.mallId, rows, req.user);
  res.status(httpStatus.OK).json(summary);
});
