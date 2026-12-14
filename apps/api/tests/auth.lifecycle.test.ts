import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { Request, Response } from 'express';
import { USER_ROLES } from '@mallcity/shared';
import { config } from '../src/configs/env.config';
import { requireRole, verifyToken } from '../src/middlewares/auth.middleware';
import { ApiError } from '../src/utils/ApiError';

describe('MC-004 JWT verification and role guard lifecycle', () => {
  it('accepts valid JWT, rejects missing/expired tokens, and enforces admin role boundaries', () => {
    const validAdminToken = jwt.sign(
      { userId: 'u-admin', email: 'admin@mallcity.com', role: USER_ROLES.ADMIN },
      config.jwt.secret,
      { expiresIn: '1h' },
    );

    const adminReq = {
      headers: { authorization: `Bearer ${validAdminToken}` },
    } as Request;

    let verifyErr: unknown;
    verifyToken(adminReq, {} as Response, (err?: unknown) => {
      verifyErr = err;
    });
    assert.equal(verifyErr, undefined);
    assert.equal(adminReq.user?.role, USER_ROLES.ADMIN);

    let roleErr: unknown;
    requireRole(USER_ROLES.ADMIN)(adminReq, {} as Response, (err?: unknown) => {
      roleErr = err;
    });
    assert.equal(roleErr, undefined);

    // Regular user denied admin route
    const userReq = {
      user: { userId: 'u-1', email: 'user@mallcity.com', role: USER_ROLES.USER },
    } as Request;
    let userRoleErr: unknown;
    requireRole(USER_ROLES.ADMIN)(userReq, {} as Response, (err?: unknown) => {
      userRoleErr = err;
    });
    assert.ok(userRoleErr instanceof ApiError && userRoleErr.statusCode === 403);

    // Missing token fails with 401
    let missingErr: unknown;
    verifyToken({ headers: {} } as Request, {} as Response, (err?: unknown) => {
      missingErr = err;
    });
    assert.ok(missingErr instanceof ApiError && missingErr.statusCode === 401);

    // Expired JWT is rejected by verifyToken (MC-066 tracks standardizing expired response to 401)
    const expiredToken = jwt.sign(
      { userId: 'u-admin', email: 'admin@mallcity.com', role: USER_ROLES.ADMIN },
      config.jwt.secret,
      { expiresIn: '-10s' },
    );
    let expiredErr: unknown;
    verifyToken(
      { headers: { authorization: `Bearer ${expiredToken}` } } as Request,
      {} as Response,
      (err?: unknown) => {
        expiredErr = err;
      },
    );
    assert.ok(expiredErr instanceof ApiError);
    assert.ok([401, 403].includes((expiredErr as ApiError).statusCode));
  });
});
