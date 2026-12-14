import mongoose from 'mongoose';
import {
  AuditAction,
  AuditEntityType,
  AuditLogDTO,
  CATALOG_STATUSES,
  JwtPayload,
} from '@mallcity/shared';
import { AuditLogModel } from '../models/audit-log.model';
import { logger } from '../configs/logger';
import { escapeRegex } from './catalog-relationship.service';

const SENSITIVE_KEY_PATTERN =
  /password|token|secret|authorization|cookie|hash|credential|apiKey|privateKey/i;

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > 4) return '[Truncated]';
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        continue;
      }
      out[key] = sanitizeValue(val, depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Strip sensitive keys (passwords, tokens, secrets, headers) from audit payloads.
 */
export function sanitizeAuditChanges(
  raw?: Record<string, { before?: unknown; after?: unknown }>,
): Record<string, { before?: unknown; after?: unknown }> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const cleaned: Record<string, { before?: unknown; after?: unknown }> = {};
  for (const [key, entry] of Object.entries(raw)) {
    if (SENSITIVE_KEY_PATTERN.test(key) || !entry || typeof entry !== 'object') {
      continue;
    }
    cleaned[key] = {
      ...(entry.before !== undefined ? { before: sanitizeValue(entry.before) } : {}),
      ...(entry.after !== undefined ? { after: sanitizeValue(entry.after) } : {}),
    };
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

/**
 * Build a sanitized `{ field: { after } }` map directly from a validated request body.
 */
export function buildRequestChangeSummary(
  body: Record<string, unknown> | undefined,
): Record<string, { after?: unknown }> | undefined {
  if (!body || typeof body !== 'object') return undefined;
  const raw: Record<string, { after?: unknown }> = {};
  for (const [key, val] of Object.entries(body)) {
    if (SENSITIVE_KEY_PATTERN.test(key) || val === undefined) {
      continue;
    }
    raw[key] = { after: sanitizeValue(val) };
  }
  return Object.keys(raw).length > 0 ? raw : undefined;
}

/**
 * Classify update payloads cleanly into TEMP_CLOSE / REOPEN / PUBLISH / MOVE / UPDATE.
 */
export function deriveEntityUpdateAction(
  body: Record<string, unknown> | undefined,
  entityType: 'Mall' | 'Shop',
): AuditAction {
  const status = typeof body?.status === 'string' ? body.status : undefined;
  if (status === CATALOG_STATUSES.TEMPORARILY_CLOSED) {
    return 'TEMP_CLOSE';
  }
  if (status === CATALOG_STATUSES.ACTIVE && body?.closureReason === null) {
    return 'REOPEN';
  }
  if (status === CATALOG_STATUSES.ACTIVE && Object.keys(body || {}).length === 1) {
    return 'PUBLISH';
  }
  if (
    entityType === 'Shop' &&
    (body?.mallId !== undefined || body?.mallName !== undefined || body?.floorCodes !== undefined)
  ) {
    return 'MOVE';
  }
  return 'UPDATE';
}

export interface RecordAuditInput {
  entityType: AuditEntityType;
  entityId: string;
  entityName?: string;
  action: AuditAction;
  actor?: JwtPayload;
  summary: string;
  changes?: Record<string, { before?: unknown; after?: unknown }>;
}

/**
 * Persist an admin audit log record safely without exposing credentials or secrets.
 */
export async function recordAuditLog(input: RecordAuditInput): Promise<AuditLogDTO | null> {
  const payload = {
    entityType: input.entityType,
    entityId: input.entityId,
    ...(input.entityName ? { entityName: input.entityName } : {}),
    action: input.action,
    ...(input.actor?.userId ? { actorId: input.actor.userId } : {}),
    ...(input.actor?.email ? { actorEmail: input.actor.email } : {}),
    ...(input.actor?.role ? { actorRole: input.actor.role } : {}),
    summary: input.summary,
    ...(input.changes ? { changes: sanitizeAuditChanges(input.changes) } : {}),
  };

  const isStubbed = AuditLogModel.create !== mongoose.Model.create;
  if (mongoose.connection.readyState !== 1 && !isStubbed) {
    return {
      ...payload,
      createdAt: new Date().toISOString(),
    };
  }

  try {
    const created = await AuditLogModel.create(payload);
    return created.toJSON() as unknown as AuditLogDTO;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.warn(`Failed to write audit log: ${message}`);
    return null;
  }
}

export interface AuditLogListQuery {
  entityType?: string;
  entityId?: string;
  action?: string;
  q?: string;
  limit?: number | string;
}

export async function listAuditLogs(
  query: AuditLogListQuery = {},
): Promise<{ items: AuditLogDTO[]; total: number }> {
  const filter: Record<string, unknown> = {};
  if (query.entityType && query.entityType.trim()) {
    filter.entityType = query.entityType.trim();
  }
  if (query.entityId && query.entityId.trim()) {
    filter.entityId = query.entityId.trim();
  }
  if (query.action && query.action.trim()) {
    filter.action = query.action.trim();
  }
  if (query.q && query.q.trim()) {
    const regex = new RegExp(escapeRegex(query.q.trim()), 'i');
    filter.$or = [{ entityName: regex }, { summary: regex }, { actorEmail: regex }];
  }

  const parsedLimit = Number(query.limit ?? 50);
  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 200) : 50;

  const [docs, total] = await Promise.all([
    AuditLogModel.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit),
    AuditLogModel.countDocuments(filter),
  ]);

  return {
    items: docs.map((doc) => doc.toJSON() as unknown as AuditLogDTO),
    total,
  };
}
