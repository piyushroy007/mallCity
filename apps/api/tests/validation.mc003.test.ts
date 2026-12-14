import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Request, Response } from 'express';
import { validate } from '../src/middlewares/validate.middleware';
import { ApiError } from '../src/utils/ApiError';
import { registerSchema } from '../src/validators/auth.validator';
import { createCitySchema } from '../src/validators/city.validator';
import { ingestLogSchema } from '../src/validators/log.validator';
import { createMallSchema } from '../src/validators/mall.validator';
import { createShopSchema, listShopsSchema } from '../src/validators/shop.validator';

describe('MC-003 Standardized request validation and uploaded file cleanup', () => {
  it('rejects unknown body fields (e.g. role escalation / arbitrary properties) with 400 and deletes uploaded temp files', async () => {
    const tmpFile = path.join(os.tmpdir(), `mc003-test-${Date.now()}.jpg`);
    fs.writeFileSync(tmpFile, 'fake-image-bytes');
    assert.equal(fs.existsSync(tmpFile), true);

    const middleware = validate(createMallSchema);
    const req = {
      params: {},
      query: {},
      body: {
        name: 'Bad Mall',
        city: 'Gurugram',
        noOffloor: 2,
        address: 'Sector 24',
        description: 'Missing nothing except extra unknown field',
        unexpectedField: 'reject-me',
      },
      file: { path: tmpFile } as Express.Multer.File,
    } as unknown as Request;

    let capturedError: unknown;
    await middleware(req, {} as Response, (err?: unknown) => {
      capturedError = err;
    });

    assert.ok(capturedError instanceof ApiError);
    assert.equal((capturedError as ApiError).statusCode, 400);
    assert.match((capturedError as ApiError).message, /unexpectedField/);
    assert.equal(fs.existsSync(tmpFile), false, 'Uploaded file must be unlinked on validation error');
  });

  it('cleans up req.files arrays on invalid shop payload and blocks role injection on register', async () => {
    const tmpA = path.join(os.tmpdir(), `mc003-a-${Date.now()}.png`);
    fs.writeFileSync(tmpA, 'fake-a');

    const shopMiddleware = validate(createShopSchema);
    const badShopReq = {
      params: {},
      query: {},
      body: { name: 'Incomplete Shop' },
      files: [{ path: tmpA } as Express.Multer.File],
    } as unknown as Request;

    let shopErr: unknown;
    await shopMiddleware(badShopReq, {} as Response, (err?: unknown) => {
      shopErr = err;
    });
    assert.ok(shopErr instanceof ApiError && shopErr.statusCode === 400);
    assert.equal(fs.existsSync(tmpA), false);

    const regMiddleware = validate(registerSchema);
    const regReq = {
      params: {},
      query: {},
      body: {
        name: 'Attacker',
        username: 'attacker1',
        email: 'attacker@example.com',
        password: 'Password123',
        role: 'admin',
      },
    } as unknown as Request;

    let regErr: unknown;
    await regMiddleware(regReq, {} as Response, (err?: unknown) => {
      regErr = err;
    });
    assert.ok(regErr instanceof ApiError && regErr.statusCode === 400);
    assert.match((regErr as ApiError).message, /role/);
  });

  it('passes valid city, parameterized shop list, and log payloads while rejecting invalid logs', async () => {
    const cityMiddleware = validate(createCitySchema);
    const cityReq = {
      params: {},
      query: {},
      body: { name: '  Pune  ', cityCode: '104', state: 'Maharashtra' },
    } as unknown as Request;

    let cityErr: unknown;
    await cityMiddleware(cityReq, {} as Response, (err?: unknown) => {
      cityErr = err;
    });
    assert.equal(cityErr, undefined);
    assert.equal(cityReq.body.name, 'Pune');
    assert.equal(cityReq.body.cityCode, 104);

    const shopListMiddleware = validate(listShopsSchema);
    const shopListReq = {
      params: { mallId: '65f111111111111111111111' },
      query: { floor: 'L1', openNow: 'true' },
      body: {},
    } as unknown as Request;
    let shopListErr: unknown;
    await shopListMiddleware(shopListReq, {} as Response, (err?: unknown) => {
      shopListErr = err;
    });
    assert.equal(shopListErr, undefined);
    assert.equal(shopListReq.query.openNow, true);

    const logMiddleware = validate(ingestLogSchema);
    const badLogReq = {
      params: {},
      query: {},
      body: { level: 'debug', message: '' },
    } as unknown as Request;
    let logErr: unknown;
    await logMiddleware(badLogReq, {} as Response, (err?: unknown) => {
      logErr = err;
    });
    assert.ok(logErr instanceof ApiError && logErr.statusCode === 400);
  });
});
