import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import httpStatus from 'http-status';
import { NextFunction, Request, Response } from 'express';
import { USER_ROLES } from '@mallcity/shared';
import { AuditLogModel } from '../src/models/audit-log.model';
import {
  buildRequestChangeSummary,
  deriveEntityUpdateAction,
  listAuditLogs,
  recordAuditLog,
  sanitizeAuditChanges,
} from '../src/services/audit-log.service';
import { listAuditLogsSchema } from '../src/validators/audit-log.validator';
import { requireRole } from '../src/middlewares/auth.middleware';

describe('MC-032 Audit Log Model, Sanitization, Action Derivation, and Access Guard', () => {
  it('declares AuditLogModel indexes and strips sensitive secret keys', () => {
    const indexes = AuditLogModel.schema.indexes();
    assert.ok(indexes.some(([spec]) => (spec as Record<string, unknown>).createdAt === -1));
    assert.ok(
      indexes.some(
        ([spec]) =>
          (spec as Record<string, unknown>).entityType === 1 &&
          (spec as Record<string, unknown>).entityId === 1,
      ),
    );
    assert.ok(indexes.some(([spec]) => (spec as Record<string, unknown>).action === 1));

    const scrubbed = sanitizeAuditChanges({
      name: { before: 'Old', after: 'New' },
      password: { before: 'p1', after: 'p2' },
      token: { after: 'jwt-secret' },
      contact: {
        after: {
          phone: '0124-111222',
          apiSecret: 'hidden',
          authToken: 'nope',
        },
      },
    });

    assert.ok(scrubbed);
    assert.deepEqual(scrubbed?.name, { before: 'Old', after: 'New' });
    assert.equal(scrubbed?.password, undefined);
    assert.equal(scrubbed?.token, undefined);
    assert.deepEqual(scrubbed?.contact?.after, { phone: '0124-111222' });

    const reqChanges = buildRequestChangeSummary({
      name: 'Nike',
      passwordHash: 'secret-hash',
      secretKey: 'private',
      shopNumber: 'G-10',
    });
    assert.deepEqual(reqChanges, {
      name: { after: 'Nike' },
      shopNumber: { after: 'G-10' },
    });
  });

  it('derives update actions accurately and supports filtered audit log listing', async (t) => {
    assert.equal(deriveEntityUpdateAction({ status: 'TEMPORARILY_CLOSED' }, 'Shop'), 'TEMP_CLOSE');
    assert.equal(
      deriveEntityUpdateAction({ status: 'ACTIVE', closureReason: null }, 'Shop'),
      'REOPEN',
    );
    assert.equal(deriveEntityUpdateAction({ status: 'ACTIVE' }, 'Mall'), 'PUBLISH');
    assert.equal(deriveEntityUpdateAction({ mallId: 'mall-2', floorCodes: ['L1'] }, 'Shop'), 'MOVE');
    assert.equal(deriveEntityUpdateAction({ description: 'Updated desc' }, 'Shop'), 'UPDATE');

    const stored: Array<Record<string, unknown>> = [];
    const origCreate = AuditLogModel.create;
    const origFind = AuditLogModel.find;
    const origCount = AuditLogModel.countDocuments;

    t.after(() => {
      AuditLogModel.create = origCreate;
      AuditLogModel.find = origFind;
      AuditLogModel.countDocuments = origCount;
    });

    (AuditLogModel as unknown as Record<string, unknown>).create = async (
      doc: Record<string, unknown>,
    ) => {
      const hydrated = new AuditLogModel(doc);
      stored.push(hydrated.toJSON() as unknown as Record<string, unknown>);
      return hydrated;
    };

    const recorded = await recordAuditLog({
      entityType: 'Shop',
      entityId: 'shop-1',
      entityName: 'Nike',
      action: 'TEMP_CLOSE',
      actor: {
        userId: 'admin-1',
        email: 'admin@mallcity.com',
        role: USER_ROLES.ADMIN,
      },
      summary: 'TEMP_CLOSE outlet Nike',
      changes: {
        status: { after: 'TEMPORARILY_CLOSED' },
        password: { after: 'do-not-store' },
      },
    });

    assert.ok(recorded);
    assert.equal(recorded?.action, 'TEMP_CLOSE');
    assert.equal(recorded?.actorEmail, 'admin@mallcity.com');
    assert.equal(recorded?.changes?.password, undefined);
    assert.equal(stored.length, 1);

    (AuditLogModel as unknown as Record<string, unknown>).find = (filter: Record<string, unknown>) => {
      const matching = stored.filter((item) => {
        if (filter.entityType && item.entityType !== filter.entityType) return false;
        if (filter.action && item.action !== filter.action) return false;
        return true;
      });
      return {
        sort: () => ({
          limit: async (lim: number) =>
            matching.slice(0, lim).map((m) => ({
              toJSON: () => m,
            })),
        }),
      };
    };
    (AuditLogModel as unknown as Record<string, unknown>).countDocuments = async (
      filter: Record<string, unknown>,
    ) =>
      stored.filter((item) => {
        if (filter.entityType && item.entityType !== filter.entityType) return false;
        if (filter.action && item.action !== filter.action) return false;
        return true;
      }).length;

    const listRes = await listAuditLogs({ entityType: 'Shop', action: 'TEMP_CLOSE' });
    assert.equal(listRes.total, 1);
    assert.equal(listRes.items[0].entityName, 'Nike');

    const emptyRes = await listAuditLogs({ entityType: 'Mall' });
    assert.equal(emptyRes.total, 0);

    // Non-admin caller blocked by requireRole(ADMIN), and invalid query blocked by Joi
    assert.ok(listAuditLogsSchema.validate({ query: { entityType: 'Bogus' } }).error);
    assert.equal(
      listAuditLogsSchema.validate({ query: { entityType: 'Shop', action: 'MOVE', limit: 25 } })
        .error,
      undefined,
    );

    const adminGuard = requireRole(USER_ROLES.ADMIN);
    let forwardedErr: { statusCode?: number } | undefined;
    adminGuard(
      {
        user: { userId: 'u1', email: 'viewer@mallcity.com', role: USER_ROLES.USER },
      } as Request,
      {} as Response,
      ((err?: unknown) => {
        forwardedErr = err as { statusCode?: number };
      }) as NextFunction,
    );
    assert.equal(forwardedErr?.statusCode, httpStatus.FORBIDDEN);
  });
});
