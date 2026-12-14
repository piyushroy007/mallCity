import fs from 'fs';
import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import httpStatus from 'http-status';
import { ApiError } from '../utils/ApiError';

async function cleanupUploadedFiles(req: Request): Promise<void> {
  const paths: string[] = [];

  if (req.file?.path) {
    paths.push(req.file.path);
  }
  if (Array.isArray(req.files)) {
    for (const file of req.files) {
      if (file?.path) paths.push(file.path);
    }
  } else if (req.files && typeof req.files === 'object') {
    for (const group of Object.values(req.files)) {
      if (Array.isArray(group)) {
        for (const file of group) {
          if (file?.path) paths.push(file.path);
        }
      }
    }
  }

  await Promise.all(
    paths.map((filePath) => fs.promises.unlink(filePath).catch(() => undefined)),
  );
}

const MULTIPART_JSON_FIELDS = new Set([
  'addressDetails',
  'contact',
  'location',
  'floors',
  'floorCodes',
  'offerings',
  'cuisineIds',
  'openingHours',
  'exceptions',
  'images',
  'facilities',
  'aliases',
  'verification',
]);

function normalizeMultipartBody(req: Request): void {
  if (!req.body || typeof req.body !== 'object') return;
  const contentType = String(req.headers?.['content-type'] || '');
  const isMultipart = contentType.includes('multipart/form-data') || Boolean(req.file || req.files);
  if (!isMultipart) return;

  const record = req.body as Record<string, unknown>;
  for (const key of MULTIPART_JSON_FIELDS) {
    const raw = record[key];
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) {
      delete record[key];
      continue;
    }
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        record[key] = JSON.parse(trimmed);
      } catch {
        // Leave original string so Joi returns a structured 400 validation error
      }
    }
  }
}

/**
 * Validates `req.params`, `req.query`, and `req.body` against a Joi envelope schema.
 * Top-level envelope allows unvalidated keys (`params`/`query`/`body` omitted by schema),
 * while each declared inner `Joi.object(...)` rejects unknown keys strictly unless
 * explicitly opted in by that schema. Cleans up uploaded temp files on validation failure.
 */
export const validate = (schema: Joi.ObjectSchema) => {
  const envelopeSchema = schema.unknown(true);

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    normalizeMultipartBody(req);

    const object = {
      params: req.params,
      query: req.query,
      body: req.body,
    };

    const hasFile = Boolean(
      req.file ||
        (Array.isArray(req.files)
          ? req.files.length > 0
          : req.files && Object.keys(req.files).length > 0),
    );

    const { value, error } = envelopeSchema.validate(object, {
      abortEarly: false,
      allowUnknown: false,
      context: { hasFile },
    });

    if (error) {
      await cleanupUploadedFiles(req);
      const details = error.details.map((d) => d.message).join(', ');
      return next(new ApiError(httpStatus.BAD_REQUEST, details));
    }

    req.body = value.body ?? req.body;
    req.params = value.params ?? req.params;
    req.query = value.query ?? req.query;

    next();
  };
};
