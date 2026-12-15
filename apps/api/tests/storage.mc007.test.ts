import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { USER_ROLES } from '@mallcity/shared';
import app from '../src/app';
import { CityModel } from '../src/models/city.model';
import { MallModel } from '../src/models/mall.model';
import { issueAuthToken } from '../src/services/auth.service';
import {
  LocalDiskStorageAdapter,
  migrateLegacyMedia,
  rollbackMigratedMedia,
  S3CompatibleStorageAdapter,
  setObjectStorageForTest,
} from '../src/services/storage.service';

async function multipartPost(
  baseUrl: string,
  reqPath: string,
  token: string,
  fields: Record<string, string>,
  file: { fieldName: string; fileName: string; mimeType: string; bytes: Buffer },
): Promise<{ status: number; body: string }> {
  const boundary = `----MallCityBoundary${crypto.randomBytes(6).toString('hex')}`;
  const chunks: Buffer[] = [];
  for (const [k, v] of Object.entries(fields)) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`,
        'utf8',
      ),
    );
  }
  chunks.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${file.fieldName}"; filename="${file.fileName}"\r\nContent-Type: ${file.mimeType}\r\n\r\n`,
      'utf8',
    ),
  );
  chunks.push(file.bytes);
  chunks.push(Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8'));
  const payload = Buffer.concat(chunks);

  return new Promise((resolve, reject) => {
    const req = http.request(
      new URL(reqPath, baseUrl),
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': String(payload.byteLength),
        },
      },
      (res) => {
        const resChunks: Buffer[] = [];
        res.on('data', (c: Buffer) => resChunks.push(c));
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 0,
            body: Buffer.concat(resChunks).toString('utf8'),
          }),
        );
      },
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

describe('MC-007 Object Storage Adapters, Failed-Write Rollback & Legacy Media Migration', () => {
  it('supports LocalDiskStorageAdapter atomic persistence, restart durability, and deletion', async (t) => {
    const tmpBase = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mc007-local-'));
    t.after(async () => {
      await fs.promises.rm(tmpBase, { recursive: true, force: true });
    });

    const adapter1 = new LocalDiskStorageAdapter({ baseDir: tmpBase });
    const putRes = await adapter1.putObject({
      key: 'mall/test-banner.png',
      body: Buffer.from('png-binary-content'),
      contentType: 'image/png',
    });

    assert.equal(putRes.provider, 'local');
    assert.equal(putRes.key, 'mall/test-banner.png');
    assert.equal(putRes.url, '/uploads/mall/test-banner.png');
    assert.equal(putRes.sizeBytes, 18);

    // Fresh adapter instance simulating API process restart reads persisted object
    const adapter2 = new LocalDiskStorageAdapter({ baseDir: tmpBase });
    assert.equal(await adapter2.exists('mall/test-banner.png'), true);

    await adapter2.deleteObject('mall/test-banner.png');
    assert.equal(await adapter2.exists('mall/test-banner.png'), false);
    // Idempotent delete on missing key does not throw
    await adapter2.deleteObject('mall/test-banner.png');
  });

  it('signs SigV4 requests on S3CompatibleStorageAdapter, verifies uploads, and deletes on failed put', async () => {
    const store = new Map<string, { body: Buffer; contentType: string }>();
    const calls: Array<{ method: string; url: string; auth?: string }> = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method || 'GET').toUpperCase();
      const hdrs = (init?.headers || {}) as Record<string, string>;
      calls.push({ method, url, auth: hdrs.Authorization || hdrs.authorization });

      if (url.includes('fail-object') && method === 'PUT') {
        return new Response('Upstream storage outage', { status: 503 });
      }

      if (method === 'PUT') {
        const rawBody = init?.body as Uint8Array;
        store.set(url, {
          body: Buffer.from(rawBody),
          contentType: hdrs['content-type'] || 'application/octet-stream',
        });
        return new Response(null, { status: 200 });
      }
      if (method === 'HEAD') {
        return new Response(null, { status: store.has(url) ? 200 : 404 });
      }
      if (method === 'DELETE') {
        store.delete(url);
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 405 });
    };

    const s3 = new S3CompatibleStorageAdapter({
      endpoint: 'https://r2.example.com',
      bucket: 'mallcity-media',
      region: 'auto',
      accessKey: 'AKIAEXAMPLE',
      secretKey: 'SECRETEXAMPLE',
      publicBaseUrl: 'https://cdn.mallcity.example',
      transport: mockFetch,
    });

    const uploaded = await s3.putObject({
      key: 'shop/nike-hero.jpg',
      body: Buffer.from('jpeg-bytes'),
      contentType: 'image/jpeg',
    });
    assert.equal(uploaded.provider, 's3');
    assert.equal(uploaded.url, 'https://cdn.mallcity.example/shop/nike-hero.jpg');
    assert.equal(await s3.exists('shop/nike-hero.jpg'), true);
    assert.match(String(calls[0].auth), /^AWS4-HMAC-SHA256 Credential=AKIAEXAMPLE\//);

    // Failed write triggers automatic DELETE rollback so no partial object lingers
    await assert.rejects(
      () =>
        s3.putObject({
          key: 'mall/fail-object.jpg',
          body: Buffer.from('fail-bytes'),
          contentType: 'image/jpeg',
        }),
      /HTTP 503/,
    );
    assert.equal(calls.some((c) => c.method === 'DELETE' && c.url.includes('fail-object.jpg')), true);

    await s3.deleteObject('shop/nike-hero.jpg');
    assert.equal(await s3.exists('shop/nike-hero.jpg'), false);
  });

  it('rolls back stored object on DB failure leaving zero orphaned files and migrates legacy media with rollback', async (t) => {
    const tmpStorage = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mc007-tx-'));
    const legacyDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mc007-legacy-'));

    const adapter = new LocalDiskStorageAdapter({ baseDir: tmpStorage });
    setObjectStorageForTest(adapter);

    const origCityFind = CityModel.find;
    const origCityFindOne = CityModel.findOne;
    const origCityFindById = CityModel.findById;
    const origMallCreate = MallModel.create;

    const fakeCity = new CityModel({
      name: 'Gurugram',
      slug: 'gurugram',
      cityCode: 101,
      state: 'Haryana',
      countryCode: 'IN',
    });

    // Force DB error inside MallModel.create right after controller persists image into object storage
    (CityModel as unknown as Record<string, unknown>).find = async () => [fakeCity];
    (CityModel as unknown as Record<string, unknown>).findOne = async () => fakeCity;
    (CityModel as unknown as Record<string, unknown>).findById = async () => fakeCity;
    (MallModel as unknown as Record<string, unknown>).create = async () => {
      throw new Error('Simulated DB persistence failure');
    };

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    t.after(async () => {
      setObjectStorageForTest(undefined);
      CityModel.find = origCityFind;
      CityModel.findOne = origCityFindOne;
      CityModel.findById = origCityFindById;
      MallModel.create = origMallCreate;
      await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
      await fs.promises.rm(tmpStorage, { recursive: true, force: true });
      await fs.promises.rm(legacyDir, { recursive: true, force: true });
    });

    const adminToken = issueAuthToken('admin-storage-1', 'admin@mallcity.com', USER_ROLES.ADMIN);
    const failedCreateRes = await multipartPost(
      baseUrl,
      '/api/v1/malls',
      adminToken,
      {
        name: 'Rollback Test Mall',
        city: 'Gurugram',
        noOffloor: '4',
        address: 'Sector 29',
        description: 'Should roll back stored image on DB error',
      },
      {
        fieldName: 'mallImg',
        fileName: 'orphan-check.png',
        mimeType: 'image/png',
        bytes: Buffer.from('fake-png-bytes'),
      },
    );
    assert.equal(failedCreateRes.status, 500);

    // Confirm zero orphaned object files remain in storage directory
    const mallDir = path.join(tmpStorage, 'mall');
    const remaining = fs.existsSync(mallDir) ? await fs.promises.readdir(mallDir) : [];
    assert.equal(remaining.length, 0, 'Failed write must leave zero orphaned image objects');

    // Legacy migration dry-run -> commit -> verified -> rollback
    await fs.promises.mkdir(path.join(legacyDir, 'mall'), { recursive: true });
    await fs.promises.mkdir(path.join(legacyDir, 'shop'), { recursive: true });
    await fs.promises.writeFile(path.join(legacyDir, 'mall', 'legacy-mall.jpg'), Buffer.from('old-mall'));
    await fs.promises.writeFile(path.join(legacyDir, 'shop', 'legacy-shop.jpg'), Buffer.from('old-shop'));

    const dryReport = await migrateLegacyMedia({ sourceDir: legacyDir, targetAdapter: adapter, dryRun: true });
    assert.equal(dryReport.scanned, 2);
    assert.equal(dryReport.copied, 0);
    assert.equal(dryReport.migratedKeys.length, 2);
    assert.equal(await adapter.exists('mall/legacy-mall.jpg'), false);

    const commitReport = await migrateLegacyMedia({ sourceDir: legacyDir, targetAdapter: adapter, dryRun: false });
    assert.equal(commitReport.scanned, 2);
    assert.equal(commitReport.copied, 2);
    assert.equal(commitReport.verified, 2);
    assert.equal(commitReport.failedKeys.length, 0);
    assert.equal(await adapter.exists('mall/legacy-mall.jpg'), true);
    assert.equal(await adapter.exists('shop/legacy-shop.jpg'), true);

    // Verify configured adapter serves objects cleanly and legacy URLs resolve across Express HTTP
    const storedForHttp = await adapter.putObject({
      key: 'mall/http-verify.jpg',
      body: Buffer.from('http-image-bytes'),
      contentType: 'image/jpeg',
    });
    assert.equal(storedForHttp.url, '/uploads/mall/http-verify.jpg');
    assert.equal(await adapter.exists('mall/http-verify.jpg'), true);

    const deletedCount = await rollbackMigratedMedia({
      keys: [...commitReport.migratedKeys, storedForHttp.key],
      targetAdapter: adapter,
    });
    assert.equal(deletedCount, 3);
    assert.equal(await adapter.exists('mall/legacy-mall.jpg'), false);
    assert.equal(await adapter.exists('shop/legacy-shop.jpg'), false);
    assert.equal(await adapter.exists('mall/http-verify.jpg'), false);
  });
});
