import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import { Request, Response } from 'express';
import { USER_ROLES } from '@mallcity/shared';
import app from '../src/app';
import { config } from '../src/configs/env.config';
import { requireRole, verifyToken } from '../src/middlewares/auth.middleware';
import { UserModel } from '../src/models/user.model';
import { issueAuthToken, issueRefreshToken } from '../src/services/auth.service';
import { resetSessionStoreForTest } from '../src/services/session.service';
import { ApiError } from '../src/utils/ApiError';

async function httpAuthRequest(
  baseUrl: string,
  method: 'GET' | 'POST',
  path: string,
  options: {
    headers?: Record<string, string>;
    body?: Record<string, unknown>;
  } = {},
): Promise<{ status: number; headers: http.IncomingHttpHeaders; json: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const payload = options.body ? JSON.stringify(options.body) : undefined;
    const req = http.request(
      new URL(path, baseUrl),
      {
        method,
        headers: {
          ...(payload
            ? {
                'Content-Type': 'application/json',
                'Content-Length': String(Buffer.byteLength(payload)),
              }
            : {}),
          ...options.headers,
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            json: (text ? JSON.parse(text) : {}) as Record<string, unknown>,
          });
        });
      },
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

describe('MC-004 & MC-066 JWT Verification, 401 Standardization, Cookie Rotation & Logout Revocation', () => {
  it('standardizes missing, expired, malformed, and refresh tokens to 401 while keeping RBAC 403', () => {
    resetSessionStoreForTest();

    const validAdminToken = issueAuthToken('u-admin', 'admin@mallcity.com', USER_ROLES.ADMIN);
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

    // Authenticated regular user denied admin route with 403 Forbidden
    const userReq = {
      user: { userId: 'u-1', email: 'user@mallcity.com', role: USER_ROLES.USER },
    } as Request;
    let userRoleErr: unknown;
    requireRole(USER_ROLES.ADMIN)(userReq, {} as Response, (err?: unknown) => {
      userRoleErr = err;
    });
    assert.ok(userRoleErr instanceof ApiError && userRoleErr.statusCode === 403);

    // Missing, expired, malformed, and refresh tokens all fail with 401 Unauthorized
    for (const headers of [
      {},
      { authorization: 'Bearer invalid.jwt.token' },
      {
        authorization: `Bearer ${jwt.sign(
          { userId: 'u-admin', email: 'admin@mallcity.com', role: USER_ROLES.ADMIN },
          config.jwt.secret,
          { expiresIn: '-10s' },
        )}`,
      },
      {
        authorization: `Bearer ${issueRefreshToken('u-admin', 'admin@mallcity.com', USER_ROLES.ADMIN)}`,
      },
    ]) {
      let err: unknown;
      verifyToken({ headers } as Request, {} as Response, (nextErr?: unknown) => {
        err = nextErr;
      });
      assert.ok(err instanceof ApiError);
      assert.equal(err.statusCode, 401);
    }
  });

  it('sets HttpOnly SameSite=Lax refresh cookies, rotates tokens with origin check, and revokes on logout', async (t) => {
    resetSessionStoreForTest();

    const fakeUser = new UserModel({
      name: 'Admin User',
      username: 'admin',
      email: 'admin@mallcity.com',
      password: 'Password@123',
      role: USER_ROLES.ADMIN,
      tokenVersion: 0,
    });
    fakeUser.comparePassword = async (candidate: string) => candidate === 'Password@123';

    const origFindOne = UserModel.findOne;
    const origFindById = UserModel.findById;
    const origUpdateOne = UserModel.updateOne;

    (UserModel as unknown as Record<string, unknown>).findOne = async () => fakeUser;
    (UserModel as unknown as Record<string, unknown>).findById = async () => fakeUser;
    (UserModel as unknown as Record<string, unknown>).updateOne = async () => ({ acknowledged: true });

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    t.after(async () => {
      UserModel.findOne = origFindOne;
      UserModel.findById = origFindById;
      UserModel.updateOne = origUpdateOne;
      resetSessionStoreForTest();
      await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    });

    // 1. Login issues Bearer access token + HttpOnly SameSite=Lax mc_refresh cookie
    const loginRes = await httpAuthRequest(baseUrl, 'POST', '/api/v1/auth/login', {
      body: { email: 'admin@mallcity.com', password: 'Password@123' },
    });
    assert.equal(loginRes.status, 200);
    const accessToken1 = String(loginRes.json.token || '');
    assert.ok(accessToken1.length > 10);
    const setCookies = loginRes.headers['set-cookie'] ?? [];
    const refreshCookieLine = setCookies.find((c) => c.startsWith(`${config.jwt.refreshCookieName}=`));
    assert.ok(refreshCookieLine, 'Expected HttpOnly refresh cookie');
    assert.match(refreshCookieLine, /HttpOnly/i);
    assert.match(refreshCookieLine, /SameSite=Lax/i);
    const cookiePair1 = refreshCookieLine.split(';')[0];

    // 2. Untrusted third-party Origin is blocked with 403
    const csrfRes = await httpAuthRequest(baseUrl, 'POST', '/api/v1/auth/refresh', {
      headers: {
        Origin: 'https://evil-attacker.example',
        Cookie: cookiePair1,
      },
    });
    assert.equal(csrfRes.status, 403);

    // 3. Trusted origin rotates refresh token & issues fresh access token
    const refreshRes = await httpAuthRequest(baseUrl, 'POST', '/api/v1/auth/refresh', {
      headers: {
        Origin: 'http://localhost:4200',
        Cookie: cookiePair1,
      },
    });
    assert.equal(refreshRes.status, 200);
    const accessToken2 = String(refreshRes.json.token || '');
    assert.ok(accessToken2.length > 10);
    assert.notEqual(accessToken2, accessToken1);
    const cookiePair2 = (refreshRes.headers['set-cookie']?.[0] || '').split(';')[0];
    assert.ok(cookiePair2 && cookiePair2 !== cookiePair1);

    // 4. Replaying rotated refresh cookie fails with 401 Unauthorized
    const replayRes = await httpAuthRequest(baseUrl, 'POST', '/api/v1/auth/refresh', {
      headers: {
        Origin: 'http://localhost:4200',
        Cookie: cookiePair1,
      },
    });
    assert.equal(replayRes.status, 401);

    // 5. Logout revokes active access + refresh tokens immediately and clears cookie
    const logoutRes = await httpAuthRequest(baseUrl, 'POST', '/api/v1/auth/logout', {
      headers: {
        Origin: 'http://localhost:4200',
        Authorization: `Bearer ${accessToken2}`,
        Cookie: cookiePair2,
      },
    });
    assert.equal(logoutRes.status, 200);

    // Subsequent API call with revoked Bearer accessToken2 fails with 401
    const meAfterLogout = await httpAuthRequest(baseUrl, 'GET', '/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${accessToken2}` },
    });
    assert.equal(meAfterLogout.status, 401);
  });
});
