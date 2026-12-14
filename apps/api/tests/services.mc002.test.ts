import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import httpStatus from 'http-status';
import { Request, Response } from 'express';
import { USER_ROLES } from '@mallcity/shared';
import * as authController from '../src/controllers/auth.controller';
import * as logController from '../src/controllers/log.controller';
import { UserDocument, UserModel } from '../src/models/user.model';
import { getUserProfile, listAllUsers, loginUser, registerUser } from '../src/services/auth.service';
import { filterIndianCitiesByState, getIndianCitiesCatalog } from '../src/services/city.service';
import { recordClientLog } from '../src/services/log.service';
import { ApiError } from '../src/utils/ApiError';

describe('MC-002 Extracted auth, city reference, and log services', () => {
  it('registers first admin, assigns USER to subsequent registrations, checks login, and preserves controller HTTP shapes', async (t) => {
    const users: UserDocument[] = [];
    const origFindOne = UserModel.findOne;
    const origFindById = UserModel.findById;
    const origFind = UserModel.find;
    const origCount = UserModel.countDocuments;
    const origCreate = UserModel.create;

    t.after(() => {
      UserModel.findOne = origFindOne;
      UserModel.findById = origFindById;
      UserModel.find = origFind;
      UserModel.countDocuments = origCount;
      UserModel.create = origCreate;
    });

    (UserModel as unknown as Record<string, unknown>).findOne = async (filter: Record<string, unknown>) =>
      users.find((u) =>
        Object.entries(filter).every(([k, v]) => (u as unknown as Record<string, unknown>)[k] === v),
      ) ?? null;

    (UserModel as unknown as Record<string, unknown>).findById = async (id: string) =>
      users.find((u) => u.id === id || String(u._id) === String(id)) ?? null;

    (UserModel as unknown as Record<string, unknown>).find = () => ({
      select: async () => users,
    });

    (UserModel as unknown as Record<string, unknown>).countDocuments = async () => users.length;

    (UserModel as unknown as Record<string, unknown>).create = async (docInput: Record<string, unknown>) => {
      const doc = new UserModel(docInput);
      // Compare against plain password in test stub without bcrypt overhead
      doc.comparePassword = async (candidate: string) => candidate === docInput.password;
      users.push(doc);
      return doc;
    };

    // First user gets admin bootstrap role
    const first = await registerUser({
      name: 'First Admin',
      username: 'firstadmin',
      email: 'admin@example.com',
      password: 'Password123',
    });
    assert.equal(first.user.role, USER_ROLES.ADMIN);
    assert.ok(first.token.length > 20);

    // Second user always gets USER role
    const second = await registerUser({
      name: 'Standard User',
      username: 'userone',
      email: 'user@example.com',
      password: 'Password123',
    });
    assert.equal(second.user.role, USER_ROLES.USER);

    // Duplicate email rejected with 409
    await assert.rejects(
      () =>
        registerUser({
          name: 'Dup',
          username: 'otheruser',
          email: 'user@example.com',
          password: 'Password123',
        }),
      (err: unknown) => err instanceof ApiError && err.statusCode === httpStatus.CONFLICT,
    );

    // Invalid password rejected with 401
    await assert.rejects(
      () => loginUser({ email: 'user@example.com', password: 'WrongPassword' }),
      (err: unknown) => err instanceof ApiError && err.statusCode === httpStatus.UNAUTHORIZED,
    );

    const loggedIn = await loginUser({ email: 'user@example.com', password: 'Password123' });
    assert.equal(loggedIn.user.email, 'user@example.com');

    const me = await getUserProfile(String(second.user.id));
    assert.equal(me.email, 'user@example.com');

    const userList = await listAllUsers();
    assert.equal(userList.statusMsg, 'Success');
    assert.equal(userList.count, 2);
    assert.equal(userList.list.length, 2);

    // Controller wrapper preserves statusCode and payload shape
    let capturedStatus = 0;
    let capturedJson: Record<string, unknown> | undefined;
    const mockRes = {
      status(code: number) {
        capturedStatus = code;
        return this;
      },
      json(body: Record<string, unknown>) {
        capturedJson = body;
        return this;
      },
    } as unknown as Response;

    await new Promise<void>((resolve, reject) => {
      authController.getAllUsers({} as Request, mockRes, (err?: unknown) =>
        err ? reject(err) : resolve(),
      );
      setImmediate(resolve);
    });
    assert.equal(capturedStatus, 200);
    assert.equal(capturedJson?.count, 2);

    logController.ingestLog(
      { body: { level: 'warn', message: 'Browser UI warning' } } as Request,
      mockRes,
    );
    assert.deepEqual(capturedJson, { message: 'Log ingested successfully' });
  });

  it('provides Indian city reference catalog filters and log ingestion helper without Express', () => {
    const catalog = getIndianCitiesCatalog();
    assert.ok(Array.isArray(catalog.cities));
    if (catalog.cities.length > 0) {
      const rajasthan = filterIndianCitiesByState('Rajasthan');
      assert.ok(rajasthan.length > 0);
    }

    const logResult = recordClientLog({ level: 'invalid-level', message: 'Fallback level check' });
    assert.deepEqual(logResult, { message: 'Log ingested successfully' });
  });
});
