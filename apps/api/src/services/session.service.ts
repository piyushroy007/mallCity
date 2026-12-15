import { JwtPayload } from '@mallcity/shared';

const revokedJtis = new Map<string, number>();
const minTokenVersionByUser = new Map<string, number>();
const MAX_REVOKED_ENTRIES = 10000;

function pruneExpiredRevocations(nowSeconds = Math.floor(Date.now() / 1000)): void {
  if (revokedJtis.size < MAX_REVOKED_ENTRIES) return;
  for (const [jti, exp] of revokedJtis.entries()) {
    if (exp > 0 && exp <= nowSeconds) {
      revokedJtis.delete(jti);
    }
  }
}

export function isSessionPayloadRevoked(payload: JwtPayload): boolean {
  if (payload.jti && revokedJtis.has(payload.jti)) {
    return true;
  }
  const minVersion = minTokenVersionByUser.get(payload.userId) ?? 0;
  const payloadVersion = payload.tokenVersion ?? 0;
  return payloadVersion < minVersion;
}

export function revokeSessionToken(payload?: Partial<JwtPayload> | null): void {
  if (!payload?.jti) return;
  pruneExpiredRevocations();
  revokedJtis.set(payload.jti, payload.exp ?? 0);
}

export function getMinTokenVersion(userId: string): number {
  return minTokenVersionByUser.get(userId) ?? 0;
}

export function bumpUserSessionVersion(userId: string, nextMinVersion?: number): number {
  const current = minTokenVersionByUser.get(userId) ?? 0;
  const target = nextMinVersion !== undefined ? Math.max(current, nextMinVersion) : current + 1;
  minTokenVersionByUser.set(userId, target);
  return target;
}

export function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  if (!cookieHeader) return {};
  const cookies: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

export function extractOrigin(headerValue?: string): string | null {
  if (!headerValue || !headerValue.trim()) return null;
  try {
    return new URL(headerValue.trim()).origin.toLowerCase();
  } catch {
    return null;
  }
}

export function isTrustedRequestOrigin(
  originHeader: string | undefined,
  refererHeader: string | undefined,
  allowedOrigins: ReadonlyArray<string>,
): boolean {
  const allowedSet = new Set(
    allowedOrigins.map((o) => extractOrigin(o) || o.trim().toLowerCase()).filter(Boolean),
  );

  const reqOrigin = extractOrigin(originHeader);
  if (reqOrigin) {
    return allowedSet.has(reqOrigin);
  }

  const refOrigin = extractOrigin(refererHeader);
  if (refOrigin) {
    return allowedSet.has(refOrigin);
  }

  // Allow non-browser / same-origin requests with no Origin/Referer headers
  return true;
}

export function resetSessionStoreForTest(): void {
  revokedJtis.clear();
  minTokenVersionByUser.clear();
}
