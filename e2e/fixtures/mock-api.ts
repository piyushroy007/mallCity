import { Page } from '@playwright/test';
import { AuthResponseDTO, CityDTO, USER_ROLES } from '@mallcity/shared';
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

  const state = {
    cities: FIXTURE_CITIES.map((c) => ({ ...c, aliases: [...(c.aliases || [])] })),
    malls: FIXTURE_MALLS.map((m) => ({ ...m })),
    shops: FIXTURE_SHOPS.map((s) => ({ ...s })),
  };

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
      if (method === 'GET') {
        const includeInactive = reqUrl.searchParams.get('includeInactive') === 'true';
        const list = includeInactive
          ? state.cities
          : state.cities.filter((c) => c.isActive !== false);
        return route.fulfill({ json: list });
      }
      if (method === 'POST') {
        const body = route.request().postDataJSON() as Partial<CityDTO>;
        const dup = state.cities.find((c) => c.cityCode === Number(body.cityCode));
        if (dup) {
          return route.fulfill({
            status: 409,
            json: { message: `City with code ${body.cityCode} already exists` },
          });
        }
        const created: CityDTO = {
          id: `city-${Date.now()}`,
          name: body.name || 'Unnamed',
          displayName: body.displayName || body.name,
          aliases: body.aliases || [],
          slug: (body.slug || body.name || 'city').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          cityCode: Number(body.cityCode || 999),
          state: body.state || 'Maharashtra',
          countryCode: (body.countryCode || 'IN').toUpperCase(),
          timezone: body.timezone || 'Asia/Kolkata',
          isActive: body.isActive !== false,
        };
        state.cities.push(created);
        return route.fulfill({
          status: 201,
          json: { msg: 'City Added', name: created.name, data: created },
        });
      }
    }

    const cityMatch = pathname.match(/^\/api\/v1\/cit(?:y|ies)\/([^/]+)$/);
    if (cityMatch && (method === 'PUT' || method === 'PATCH')) {
      const targetId = cityMatch[1];
      const body = route.request().postDataJSON() as Partial<CityDTO>;
      const existing = state.cities.find((c) => c.id === targetId || c._id === targetId);
      if (!existing) {
        return route.fulfill({ status: 404, json: { message: 'City not found' } });
      }
      Object.assign(existing, body);
      return route.fulfill({
        json: { msg: 'City Updated', data: existing },
      });
    }

    if (pathname === '/api/v1/mall' || pathname === '/api/v1/malls') {
      const cityParam = (reqUrl.searchParams.get('city') || '').toLowerCase();
      const activeCities = new Set(
        state.cities.filter((c) => c.isActive !== false).map((c) => c.name.toLowerCase()),
      );
      const filtered = state.malls.filter((m) => {
        if (!activeCities.has(m.city.toLowerCase())) return false;
        if (cityParam && m.city.toLowerCase() !== cityParam) return false;
        return true;
      });
      return route.fulfill({ json: filtered });
    }

    if (pathname === '/api/v1/shop' || pathname === '/api/v1/shops') {
      const mallId = reqUrl.searchParams.get('mallId');
      const cityParam = (reqUrl.searchParams.get('city') || '').toLowerCase();
      const mallName = (reqUrl.searchParams.get('mallName') || '').toLowerCase();

      const filtered = state.shops.filter((shop) => {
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
