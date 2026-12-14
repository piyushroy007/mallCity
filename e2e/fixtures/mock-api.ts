import { Page } from '@playwright/test';
import { AuthResponseDTO, USER_ROLES } from '@mallcity/shared';
import { FIXTURE_CITIES, FIXTURE_MALLS, FIXTURE_SHOPS } from './catalog-fixtures';

export const IS_LIVE_E2E = process.env.E2E_MODE === 'live';

function base64UrlEncode(obj: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(obj))
    .toString('base64')
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export function createTestJwt(payload: {
  userId: string;
  email: string;
  role: string;
  expOffsetSeconds: number;
}): string {
  const header = base64UrlEncode({ alg: 'HS256', typ: 'JWT' });
  const exp = Math.floor(Date.now() / 1000) + payload.expOffsetSeconds;
  const body = base64UrlEncode({
    userId: payload.userId,
    email: payload.email,
    role: payload.role,
    exp,
  });
  return `${header}.${body}.fixture-signature`;
}

export async function attachApiFixturesIfOffline(page: Page): Promise<void> {
  if (IS_LIVE_E2E) {
    return;
  }

  await page.route('http://localhost:5000/api/**', async (route) => {
    const reqUrl = new URL(route.request().url());
    const pathname = reqUrl.pathname;
    const method = route.request().method();

    if (pathname.endsWith('/health')) {
      return route.fulfill({ json: { status: 'ok' } });
    }

    if (pathname === '/api/v1/auth/login' && method === 'POST') {
      const body = route.request().postDataJSON() as { email?: string; password?: string };
      const isAdmin = body.email === 'admin@mallcity.com';
      const role = isAdmin ? USER_ROLES.ADMIN : USER_ROLES.USER;
      const userId = isAdmin ? 'fixture-admin-1' : 'fixture-user-1';
      const email = body.email || 'user@mallcity.com';
      const response: AuthResponseDTO = {
        token: createTestJwt({ userId, email, role, expOffsetSeconds: 3600 }),
        user: {
          id: userId,
          name: isAdmin ? 'CI Admin' : 'Regular User',
          username: isAdmin ? 'ciadmin' : 'regularuser',
          email,
          role,
        },
      };
      return route.fulfill({ json: response });
    }

    if (pathname === '/api/v1/auth/me' && method === 'GET') {
      const auth = route.request().headers()['authorization'] || '';
      if (!auth.startsWith('Bearer ')) {
        return route.fulfill({ status: 401, json: { message: 'Authentication token required' } });
      }
      const token = auth.slice(7);
      const parts = token.split('.');
      let decoded: { userId?: string; email?: string; role?: string } = {};
      if (parts.length === 3) {
        try {
          decoded = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as typeof decoded;
        } catch {
          /* ignore */
        }
      }
      const isAdmin = decoded.role === USER_ROLES.ADMIN;
      return route.fulfill({
        json: {
          id: decoded.userId || (isAdmin ? 'fixture-admin-1' : 'fixture-user-1'),
          name: isAdmin ? 'CI Admin' : 'Regular User',
          username: isAdmin ? 'ciadmin' : 'regularuser',
          email: decoded.email || (isAdmin ? 'admin@mallcity.com' : 'user@mallcity.com'),
          role: isAdmin ? USER_ROLES.ADMIN : USER_ROLES.USER,
        },
      });
    }

    if (pathname === '/api/v1/city' || pathname === '/api/v1/cities') {
      return route.fulfill({ json: FIXTURE_CITIES });
    }

    if (pathname === '/api/v1/mall' || pathname === '/api/v1/malls') {
      const cityParam = (reqUrl.searchParams.get('city') || '').toLowerCase();
      const filtered = cityParam
        ? FIXTURE_MALLS.filter((m) => m.city.toLowerCase() === cityParam)
        : FIXTURE_MALLS;
      return route.fulfill({ json: filtered });
    }

    if (pathname === '/api/v1/shop' || pathname === '/api/v1/shops') {
      const mallId = reqUrl.searchParams.get('mallId');
      const cityParam = (reqUrl.searchParams.get('city') || '').toLowerCase();
      const mallName = (reqUrl.searchParams.get('mallName') || '').toLowerCase();

      const filtered = FIXTURE_SHOPS.filter((shop) => {
        if (mallId && shop.mallId !== mallId) return false;
        if (cityParam && shop.city.toLowerCase() !== cityParam) return false;
        if (mallName && shop.mallName.toLowerCase() !== mallName) return false;
        return true;
      });
      return route.fulfill({ json: filtered });
    }

    if (pathname === '/api/v1/logs' && method === 'POST') {
      return route.fulfill({ json: { message: 'Log ingested successfully' } });
    }

    return route.fulfill({ status: 404, json: { message: `Unhandled mock endpoint: ${pathname}` } });
  });
}
