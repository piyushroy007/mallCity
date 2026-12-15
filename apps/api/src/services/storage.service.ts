import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { config } from '../configs/env.config';
import { logger } from '../configs/logger';

export type MediaFolder = 'mall' | 'shop' | 'misc';

export interface StoragePutInput {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface StoredObjectResult {
  provider: string;
  key: string;
  url: string;
  sizeBytes: number;
  contentType: string;
}

export interface ObjectStorageAdapter {
  readonly providerName: string;
  putObject(input: StoragePutInput): Promise<StoredObjectResult>;
  exists(key: string): Promise<boolean>;
  deleteObject(key: string): Promise<void>;
  getPublicUrl(key: string): string;
}

export function sanitizeStorageKey(rawKey: string): string {
  const parts = rawKey
    .replace(/\\/g, '/')
    .split('/')
    .map((segment) => segment.trim().replace(/[^a-zA-Z0-9._-]/g, '-'))
    .filter((segment) => segment.length > 0 && segment !== '.' && segment !== '..');
  if (parts.length === 0) {
    throw new Error('Storage object key must contain at least one valid path segment');
  }
  return parts.join('/');
}

export function buildMediaStorageKey(folder: MediaFolder, originalName: string): string {
  const ext = path.extname(originalName || '').toLowerCase().replace(/[^.a-z0-9]/g, '') || '.jpg';
  const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  return sanitizeStorageKey(`${folder}/${folder}-${unique}${ext}`);
}

export class LocalDiskStorageAdapter implements ObjectStorageAdapter {
  readonly providerName = 'local';
  private readonly baseDir: string;
  private readonly publicBaseUrl: string;

  constructor(options: { baseDir: string; publicBaseUrl?: string }) {
    this.baseDir = path.resolve(options.baseDir);
    this.publicBaseUrl = (options.publicBaseUrl || '').trim().replace(/\/+$/, '');
  }

  private resolveTargetPath(key: string): string {
    const cleanKey = sanitizeStorageKey(key);
    const fullPath = path.resolve(this.baseDir, cleanKey);
    const normalizedBase = this.baseDir.endsWith(path.sep) ? this.baseDir : `${this.baseDir}${path.sep}`;
    if (!fullPath.startsWith(normalizedBase)) {
      throw new Error(`Invalid local storage key outside baseDir: ${key}`);
    }
    return fullPath;
  }

  getPublicUrl(key: string): string {
    const cleanKey = sanitizeStorageKey(key);
    return this.publicBaseUrl ? `${this.publicBaseUrl}/uploads/${cleanKey}` : `/uploads/${cleanKey}`;
  }

  async putObject(input: StoragePutInput): Promise<StoredObjectResult> {
    const cleanKey = sanitizeStorageKey(input.key);
    const targetPath = this.resolveTargetPath(cleanKey);
    const parentDir = path.dirname(targetPath);
    await fs.promises.mkdir(parentDir, { recursive: true });

    const tmpPath = `${targetPath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    try {
      await fs.promises.writeFile(tmpPath, input.body);
      await fs.promises.rename(tmpPath, targetPath);
    } catch (err) {
      await fs.promises.unlink(tmpPath).catch(() => undefined);
      throw err;
    }

    return {
      provider: this.providerName,
      key: cleanKey,
      url: this.getPublicUrl(cleanKey),
      sizeBytes: input.body.byteLength,
      contentType: input.contentType,
    };
  }

  async exists(key: string): Promise<boolean> {
    try {
      const targetPath = this.resolveTargetPath(key);
      const stat = await fs.promises.stat(targetPath);
      return stat.isFile() && stat.size > 0;
    } catch {
      return false;
    }
  }

  async deleteObject(key: string): Promise<void> {
    try {
      const targetPath = this.resolveTargetPath(key);
      await fs.promises.unlink(targetPath);
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== 'ENOENT') {
        throw err;
      }
    }
  }
}

export interface S3CompatibleOptions {
  endpoint: string;
  bucket: string;
  region: string;
  accessKey: string;
  secretKey: string;
  publicBaseUrl?: string;
  transport?: typeof fetch;
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

export class S3CompatibleStorageAdapter implements ObjectStorageAdapter {
  readonly providerName = 's3';
  private readonly endpoint: string;
  private readonly bucket: string;
  private readonly region: string;
  private readonly accessKey: string;
  private readonly secretKey: string;
  private readonly publicBaseUrl: string;
  private readonly transport: typeof fetch;

  constructor(options: S3CompatibleOptions) {
    if (!options.endpoint || !options.bucket || !options.accessKey || !options.secretKey) {
      throw new Error(
        'S3CompatibleStorageAdapter requires endpoint, bucket, accessKey, and secretKey',
      );
    }
    this.endpoint = options.endpoint.trim().replace(/\/+$/, '');
    this.bucket = options.bucket.trim().replace(/^\/+|\/+$/g, '');
    this.region = options.region.trim() || 'auto';
    this.accessKey = options.accessKey;
    this.secretKey = options.secretKey;
    this.publicBaseUrl = (options.publicBaseUrl || '').trim().replace(/\/+$/, '');
    this.transport = options.transport ?? fetch;
  }

  private buildObjectEndpointUrl(key: string): URL {
    const cleanKey = sanitizeStorageKey(key);
    return new URL(`${this.endpoint}/${this.bucket}/${cleanKey}`);
  }

  getPublicUrl(key: string): string {
    const cleanKey = sanitizeStorageKey(key);
    if (this.publicBaseUrl) {
      return `${this.publicBaseUrl}/${cleanKey}`;
    }
    return `${this.endpoint}/${this.bucket}/${cleanKey}`;
  }

  private signHeaders(
    method: 'PUT' | 'HEAD' | 'DELETE',
    url: URL,
    payload: Buffer | string,
    extraHeaders: Record<string, string> = {},
  ): Record<string, string> {
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = sha256Hex(payload);

    const baseHeaders: Record<string, string> = {
      host: url.host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      ...extraHeaders,
    };

    const sortedKeys = Object.keys(baseHeaders).sort();
    const canonicalHeaders = sortedKeys.map((k) => `${k}:${baseHeaders[k].trim()}\n`).join('');
    const signedHeaders = sortedKeys.join(';');
    const canonicalRequest = [
      method,
      url.pathname,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const credentialScope = `${dateStamp}/${this.region}/s3/aws4_request`;
    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join(
      '\n',
    );

    const kDate = hmacSha256(`AWS4${this.secretKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, this.region);
    const kService = hmacSha256(kRegion, 's3');
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = hmacSha256(kSigning, stringToSign).toString('hex');

    return {
      ...baseHeaders,
      Authorization: `AWS4-HMAC-SHA256 Credential=${this.accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    };
  }

  async putObject(input: StoragePutInput): Promise<StoredObjectResult> {
    const cleanKey = sanitizeStorageKey(input.key);
    const targetUrl = this.buildObjectEndpointUrl(cleanKey);
    const headers = this.signHeaders('PUT', targetUrl, input.body, {
      'content-type': input.contentType,
    });

    const response = await this.transport(targetUrl.toString(), {
      method: 'PUT',
      headers,
      body: new Uint8Array(input.body),
    });

    if (!response.ok) {
      await this.deleteObject(cleanKey).catch(() => undefined);
      throw new Error(`Cloud object upload failed with HTTP ${response.status}`);
    }

    return {
      provider: this.providerName,
      key: cleanKey,
      url: this.getPublicUrl(cleanKey),
      sizeBytes: input.body.byteLength,
      contentType: input.contentType,
    };
  }

  async exists(key: string): Promise<boolean> {
    const targetUrl = this.buildObjectEndpointUrl(key);
    const headers = this.signHeaders('HEAD', targetUrl, '');
    try {
      const response = await this.transport(targetUrl.toString(), {
        method: 'HEAD',
        headers,
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async deleteObject(key: string): Promise<void> {
    const targetUrl = this.buildObjectEndpointUrl(key);
    const headers = this.signHeaders('DELETE', targetUrl, '');
    const response = await this.transport(targetUrl.toString(), {
      method: 'DELETE',
      headers,
    });
    if (!response.ok && response.status !== 404) {
      throw new Error(`Cloud object delete failed with HTTP ${response.status}`);
    }
  }
}

export function createStorageAdapterFromConfig(
  storageCfg = config.storage,
): ObjectStorageAdapter {
  if (storageCfg.provider === 's3' && storageCfg.cloudEndpoint && storageCfg.cloudBucket) {
    return new S3CompatibleStorageAdapter({
      endpoint: storageCfg.cloudEndpoint,
      bucket: storageCfg.cloudBucket,
      region: storageCfg.cloudRegion,
      accessKey: storageCfg.cloudAccessKey,
      secretKey: storageCfg.cloudSecretKey,
      publicBaseUrl: storageCfg.publicBaseUrl,
    });
  }

  return new LocalDiskStorageAdapter({
    baseDir: storageCfg.localDir,
    publicBaseUrl: storageCfg.publicBaseUrl,
  });
}

let activeAdapter: ObjectStorageAdapter = createStorageAdapterFromConfig();

export function getObjectStorage(): ObjectStorageAdapter {
  return activeAdapter;
}

export function setObjectStorageForTest(adapter?: ObjectStorageAdapter): void {
  activeAdapter = adapter ?? createStorageAdapterFromConfig();
}

export async function persistUploadedImage(
  file: Express.Multer.File,
  folder: MediaFolder,
): Promise<StoredObjectResult> {
  const key = buildMediaStorageKey(folder, file.originalname || file.filename || 'upload.jpg');
  try {
    const buffer =
      file.buffer && file.buffer.byteLength > 0
        ? file.buffer
        : await fs.promises.readFile(file.path);
    return await getObjectStorage().putObject({
      key,
      body: buffer,
      contentType: file.mimetype || 'image/jpeg',
    });
  } finally {
    if (file.path) {
      await fs.promises.unlink(file.path).catch(() => undefined);
    }
  }
}

export async function rollbackUploadedImage(stored?: StoredObjectResult | null): Promise<void> {
  if (!stored?.key) return;
  try {
    await getObjectStorage().deleteObject(stored.key);
    logger.warn(`Rolled back stored media object '${stored.key}' after failed write.`);
  } catch (err) {
    logger.error(`Failed to roll back stored media object '${stored.key}': ${String(err)}`);
  }
}

export interface MediaMigrationReport {
  scanned: number;
  copied: number;
  verified: number;
  skippedExisting: number;
  failedKeys: string[];
  migratedKeys: string[];
}

function detectImageMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  if (ext === '.svg') return 'image/svg+xml';
  return 'image/jpeg';
}

export async function migrateLegacyMedia(options: {
  sourceDir: string;
  targetAdapter: ObjectStorageAdapter;
  dryRun?: boolean;
}): Promise<MediaMigrationReport> {
  const report: MediaMigrationReport = {
    scanned: 0,
    copied: 0,
    verified: 0,
    skippedExisting: 0,
    failedKeys: [],
    migratedKeys: [],
  };

  const rootDir = path.resolve(options.sourceDir);
  if (!fs.existsSync(rootDir)) {
    return report;
  }

  const walk = async (dir: string, prefix: string): Promise<void> => {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const fullPath = path.join(dir, entry.name);
      const relKey = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(fullPath, relKey);
      } else if (entry.isFile()) {
        report.scanned += 1;
        const cleanKey = sanitizeStorageKey(relKey);
        const alreadyExists = await options.targetAdapter.exists(cleanKey);
        if (alreadyExists) {
          report.skippedExisting += 1;
          report.verified += 1;
          continue;
        }
        if (options.dryRun) {
          report.migratedKeys.push(cleanKey);
          continue;
        }
        try {
          const body = await fs.promises.readFile(fullPath);
          await options.targetAdapter.putObject({
            key: cleanKey,
            body,
            contentType: detectImageMimeType(fullPath),
          });
          const verified = await options.targetAdapter.exists(cleanKey);
          if (!verified) {
            await options.targetAdapter.deleteObject(cleanKey).catch(() => undefined);
            report.failedKeys.push(cleanKey);
          } else {
            report.copied += 1;
            report.verified += 1;
            report.migratedKeys.push(cleanKey);
          }
        } catch {
          await options.targetAdapter.deleteObject(cleanKey).catch(() => undefined);
          report.failedKeys.push(cleanKey);
        }
      }
    }
  };

  await walk(rootDir, '');
  return report;
}

export async function rollbackMigratedMedia(options: {
  keys: ReadonlyArray<string>;
  targetAdapter: ObjectStorageAdapter;
}): Promise<number> {
  let deleted = 0;
  for (const key of options.keys) {
    try {
      await options.targetAdapter.deleteObject(key);
      deleted += 1;
    } catch {
      // ignore individual cleanup errors
    }
  }
  return deleted;
}
