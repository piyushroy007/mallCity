import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Page, Request as PwRequest } from '@playwright/test';
import {
  AUDIENCE_CODES,
  AudienceCode,
  AuditAction,
  AuditEntityType,
  AuditLogDTO,
  AuthResponseDTO,
  BrandDTO,
  buildDefaultFloors,
  buildPaginationMeta,
  buildSeedCategoryList,
  CategoryDTO,
  CityDTO,
  DashboardSummaryDTO,
  DatedExceptionDTO,
  evaluateOpeningStatus,
  expandCategoryFilterSet,
  HoursMode,
  ImportCommitResponseDTO,
  ImportPreviewResponseDTO,
  ImportPreviewRowDTO,
  ImportRowIssueDTO,
  MallDTO,
  MAX_PAGE_LIMIT,
  normalizeCityText,
  normalizeFloorCode,
  normalizePagination,
  normalizeSlug,
  paginateArray,
  parseShoppingIntent,
  rankMallsForIntent,
  resolveMallDirectionsUrl,
  ShopDTO,
  ShopOfferingDTO,
  USER_ROLES,
  validateWeeklySchedule,
  Weekday,
  WeekdayScheduleDTO,
  wouldCreateCategoryCycle,
} from '@mallcity/shared';
import { FIXTURE_CITIES, FIXTURE_MALLS, FIXTURE_SHOPS } from './catalog-fixtures';

export const IS_LIVE_E2E = process.env.E2E_MODE === 'live';

/**
 * Resolve the target mall's canonical ID for live-API Playwright specs while
 * returning the deterministic offline fixture ID when running mocked.
 */
export async function resolveMallIdForE2E(
  page: Page,
  fallbackOfflineId: string,
  mallName: string,
  city = 'Gurugram',
): Promise<string> {
  if (!IS_LIVE_E2E) {
    return fallbackOfflineId;
  }
  const apiBase = process.env.E2E_API_URL || 'http://127.0.0.1:5000';
  const response = await page.request.get(
    `${apiBase}/api/v1/mall?city=${encodeURIComponent(city)}&q=${encodeURIComponent(mallName)}`,
  );
  const malls = (await response.json()) as Array<{ id?: string; _id?: string; name?: string }>;
  const exact = malls.find((m) => m.name?.toLowerCase() === mallName.toLowerCase()) ?? malls[0];
  return String(exact?.id || exact?._id || fallbackOfflineId);
}

function parseRequestFields(request: PwRequest): Record<string, string> {
  const contentType = request.headers()['content-type'] || '';
  if (!contentType.includes('multipart/form-data')) {
    return (request.postDataJSON() || {}) as Record<string, string>;
  }
  const raw = request.postDataBuffer()?.toString('utf8') || '';
  const matchBoundary = contentType.match(/boundary=([^\s;]+)/);
  if (!matchBoundary) return {};
  const boundary = `--${matchBoundary[1]}`;
  const out: Record<string, string> = {};
  for (const part of raw.split(boundary)) {
    const nameMatch = part.match(/name="([^"]+)"/);
    if (!nameMatch) continue;
    const fieldName = nameMatch[1];
    if (part.includes('filename="')) {
      const fnMatch = part.match(/filename="([^"]+)"/);
      if (fnMatch) out.__uploadedFilename = fnMatch[1];
      continue;
    }
    const bodyStart = part.indexOf('\r\n\r\n');
    if (bodyStart === -1) continue;
    out[fieldName] = part.slice(bodyStart + 4).replace(/\r\n$/, '');
  }
  return out;
}

function parseUploadedFileBody(request: PwRequest): string {
  const buf = request.postDataBuffer();
  const raw = buf ? buf.toString('utf8') : request.postData() || '';
  const contentType = request.headers()['content-type'] || '';
  const matchBoundary = contentType.match(/boundary=([^\s;]+)/);
  if (!matchBoundary) return raw;
  const boundary = `--${matchBoundary[1]}`;
  for (const part of raw.split(boundary)) {
    if (!part.includes('filename=')) continue;
    const bodyStart = part.indexOf('\r\n\r\n');
    const altStart = bodyStart !== -1 ? bodyStart + 4 : part.indexOf('\n\n') + 2;
    if (altStart >= 2) {
      const extracted = part.slice(altStart).replace(/\r?\n--$/, '').replace(/\r?\n$/, '');
      if (extracted) return extracted;
    }
    const fnMatch = part.match(/filename="([^"]+)"/);
    if (fnMatch) {
      const candidate = path.join(os.tmpdir(), path.basename(fnMatch[1]));
      if (fs.existsSync(candidate)) {
        return fs.readFileSync(candidate, 'utf8');
      }
    }
  }
  return '';
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function csvCell(val: string): string {
  return /[",\r\n]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val;
}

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
    categories: buildSeedCategoryList() as CategoryDTO[],
    brands: [
      { id: 'brand-nike', name: 'Nike', slug: 'nike', aliases: ['Nike India'], defaultCategoryIds: ['cat-sports-shoes', 'cat-sportswear'], logo: 'assets/images/b2.jpg', website: 'https://www.nike.com', isActive: true },
      { id: 'brand-adidas', name: 'Adidas', slug: 'adidas', aliases: ['Adidas Originals'], defaultCategoryIds: ['cat-sports-shoes', 'cat-sportswear'], logo: 'assets/images/b2.jpg', isActive: true },
      { id: 'brand-bata', name: 'Bata', slug: 'bata', aliases: [], defaultCategoryIds: ['cat-footwear', 'cat-accessories'], logo: 'assets/images/b2.jpg', isActive: true },
      { id: 'brand-zara', name: 'Zara', slug: 'zara', aliases: ['ZARA'], defaultCategoryIds: ['cat-clothing', 'cat-footwear'], logo: 'assets/images/b2.jpg', isActive: true },
    ] as BrandDTO[],
    auditLogs: [] as AuditLogDTO[],
  };

  const pushAudit = (entry: {
    entityType: AuditEntityType;
    entityId: string;
    entityName?: string;
    action: AuditAction;
    summary: string;
  }) => {
    state.auditLogs.unshift({
      id: `audit-${Date.now()}-${state.auditLogs.length + 1}`,
      ...entry,
      actorId: 'fixture-admin-1',
      actorEmail: 'admin@mallcity.com',
      actorRole: USER_ROLES.ADMIN,
      createdAt: new Date().toISOString(),
    });
  };

  await page.route('http://localhost:5000/api/**', async (route) => {
    const reqUrl = new URL(route.request().url());
    const pathname = reqUrl.pathname;
    const method = route.request().method();

    if (pathname.endsWith('/health/ready')) {
      return route.fulfill({ json: { status: 'ready', db: 'connected', uptime: 12 } });
    }
    if (pathname.endsWith('/health')) {
      return route.fulfill({ json: { status: 'ok' } });
    }

    if (pathname === '/api/v1/search' && method === 'GET') {
      const q = (reqUrl.searchParams.get('q') || '').trim();
      const cityParam = (reqUrl.searchParams.get('city') || '').trim();
      const cityIdParam = (reqUrl.searchParams.get('cityId') || '').trim();
      const onlyMatches = reqUrl.searchParams.get('onlyMatches') === 'true';
      const explicitOpenNow = reqUrl.searchParams.get('openNow') === 'true';
      const atParam = reqUrl.searchParams.get('at');
      const evalNow = atParam ? new Date(atParam) : new Date();
      const { page, limit } = normalizePagination({
        page: reqUrl.searchParams.get('page') ? Number(reqUrl.searchParams.get('page')) : undefined,
        limit: reqUrl.searchParams.get('limit') ? Number(reqUrl.searchParams.get('limit')) : undefined,
      });

      const activeCities = state.cities.filter((c) => c.isActive !== false);
      const activeCats = state.categories.filter((c) => c.isActive !== false);
      const activeBrands = state.brands.filter((b) => b.isActive !== false);
      const parsed = parseShoppingIntent({
        query: q,
        cities: activeCities,
        categories: activeCats,
        brands: activeBrands,
      });

      const overrideCats = reqUrl.searchParams.getAll('category').flatMap((v) => v.split(',')).filter(Boolean);
      const overrideAuds = reqUrl.searchParams
        .getAll('audience')
        .flatMap((v) => v.split(','))
        .map((a) => a.trim().toUpperCase())
        .filter((a): a is AudienceCode => (AUDIENCE_CODES as readonly string[]).includes(a));
      const overrideBrands = reqUrl.searchParams.getAll('brand').flatMap((v) => v.split(',')).filter(Boolean);

      if (overrideCats.length > 0) {
        parsed.matchedCategorySlugs = overrideCats.map(normalizeSlug);
        parsed.matchedCategoryNames = overrideCats.map(
          (slug) => activeCats.find((c) => normalizeSlug(c.slug) === normalizeSlug(slug))?.name ?? slug,
        );
      }
      if (overrideAuds.length > 0) parsed.audiences = overrideAuds;
      if (overrideBrands.length > 0) {
        parsed.matchedBrandSlugs = overrideBrands.map(normalizeSlug);
        parsed.matchedBrandNames = overrideBrands;
      }
      if (explicitOpenNow) parsed.openNow = true;

      const matchesCity = (c: CityDTO, term: string) => {
        const clean = normalizeCityText(term);
        const slug = normalizeSlug(term);
        return [c.name, c.displayName, c.slug, ...(c.aliases ?? [])].some(
          (v) => typeof v === 'string' && (normalizeCityText(v) === clean || normalizeSlug(v) === slug),
        );
      };

      let matchedCities: CityDTO[] = [];
      const requestedTerm = cityIdParam || cityParam || parsed.cityQuery || '';
      if (cityIdParam) {
        matchedCities = activeCities.filter((c) => (c.id || c._id) === cityIdParam);
      } else if (cityParam) {
        matchedCities = activeCities.filter((c) => matchesCity(c, cityParam));
      } else if (parsed.cityQuery) {
        matchedCities = activeCities.filter((c) => matchesCity(c, parsed.cityQuery!));
      } else if (activeCities.length > 0) {
        matchedCities = [activeCities.find((c) => normalizeSlug(c.slug || c.name) === 'gurugram') ?? activeCities[0]];
      }

      if (matchedCities.length > 1) {
        return route.fulfill({
          json: {
            query: q,
            parsedIntent: parsed,
            ambiguousCities: matchedCities,
            onlyMatches,
            totalMatchedMalls: 0,
            rankedMalls: [],
            meta: buildPaginationMeta(0, page, limit),
          },
        });
      }

      const targetCity = matchedCities[0];
      if (!targetCity) {
        return route.fulfill({
          json: {
            query: q,
            parsedIntent: parsed,
            ...(requestedTerm ? { unavailableCity: requestedTerm } : {}),
            onlyMatches,
            totalMatchedMalls: 0,
            rankedMalls: [],
            meta: buildPaginationMeta(0, page, limit),
          },
        });
      }

      const cityId = String(targetCity.id || targetCity._id);
      const cityMalls = state.malls
        .filter(
          (m) =>
            (m.cityId === cityId || m.city.toLowerCase() === targetCity.name.toLowerCase()) &&
            ((m.status || 'ACTIVE') === 'ACTIVE' || m.status === 'TEMPORARILY_CLOSED'),
        )
        .map((m) => ({
          ...m,
          openingStatus: evaluateOpeningStatus({
            now: evalNow,
            timezone: targetCity.timezone,
            entityStatus: m.status,
            closureReason: m.closureReason,
            mallWeeklyHours: m.openingHours,
            mallExceptions: m.exceptions,
          }),
        }));
      const mallById = new Map(cityMalls.map((m) => [String(m.id || m._id), m]));
      const cityShops = state.shops
        .filter((s) => mallById.has(String(s.mallId || '')))
        .map((s) => {
          const pm = mallById.get(String(s.mallId || ''));
          return {
            ...s,
            openingStatus: evaluateOpeningStatus({
              now: evalNow,
              timezone: targetCity.timezone,
              entityStatus: s.status,
              mallStatus: pm?.status,
              closureReason: s.closureReason ?? pm?.closureReason,
              hoursMode: s.hoursMode,
              outletWeeklyHours: s.openingHours,
              outletExceptions: s.exceptions,
              mallWeeklyHours: pm?.openingHours,
              mallExceptions: pm?.exceptions,
            }),
          };
        });

      const rankedAll = rankMallsForIntent({
        malls: cityMalls,
        shops: cityShops,
        categories: activeCats,
        brands: activeBrands,
        parsedIntent: parsed,
      });
      const totalMatchedMalls = rankedAll.filter((r) => r.matchState === 'MATCH').length;
      const visible = onlyMatches ? rankedAll.filter((r) => r.matchState === 'MATCH') : rankedAll;
      const skip = (page - 1) * limit;
      const topWinner = rankedAll.find((r) => r.matchState === 'MATCH');
      return route.fulfill({
        json: {
          query: q,
          parsedIntent: parsed,
          city: targetCity,
          onlyMatches,
          totalMatchedMalls,
          ...(topWinner
            ? {
                topRecommendation: `${topWinner.mall.name} leads with ${topWinner.matchingCount} verified matching ${topWinner.matchingCount === 1 ? 'outlet' : 'outlets'}.`,
              }
            : {}),
          rankedMalls: visible.slice(skip, skip + limit),
          meta: buildPaginationMeta(visible.length, page, limit),
        },
      });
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

    if (pathname === '/api/v1/auth/refresh' && method === 'POST') {
      return route.fulfill({ status: 401, json: { message: 'Refresh token missing or expired' } });
    }

    if (pathname === '/api/v1/auth/logout' && method === 'POST') {
      return route.fulfill({ json: { message: 'Logged out successfully' } });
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
        pushAudit({
          entityType: 'City',
          entityId: String(created.id),
          entityName: created.name,
          action: 'CREATE',
          summary: `Created city ${created.name}`,
        });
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
      pushAudit({
        entityType: 'City',
        entityId: String(existing.id || targetId),
        entityName: existing.name,
        action: 'UPDATE',
        summary: `Updated city ${existing.name}`,
      });
      return route.fulfill({
        json: { msg: 'City Updated', data: existing },
      });
    }

    if (pathname === '/api/v1/mall' || pathname === '/api/v1/malls') {
      if (method === 'GET') {
        const cityParam = (reqUrl.searchParams.get('city') || '').toLowerCase();
        const cityIdParam = reqUrl.searchParams.get('cityId') || '';
        const statusParam = reqUrl.searchParams.get('status') || '';
        const sortParam = reqUrl.searchParams.get('sort') || 'name';
        const openNowParam = reqUrl.searchParams.get('openNow') === 'true';
        const atParam = reqUrl.searchParams.get('at');
        const qParam = (reqUrl.searchParams.get('q') || '').trim().toLowerCase();
        const includeUnpublished = reqUrl.searchParams.get('includeUnpublished') === 'true';
        const pageParam = reqUrl.searchParams.get('page');
        const limitParam = reqUrl.searchParams.get('limit');
        const evalNow = atParam ? new Date(atParam) : new Date();
        const activeCities = state.cities.filter((c) => c.isActive !== false);
        const activeCityNames = new Set(activeCities.map((c) => c.name.toLowerCase()));
        const timezoneByCityId = new Map(
          state.cities
            .filter((c) => Boolean(c.id || c._id) && Boolean(c.timezone))
            .map((c) => [String(c.id || c._id), String(c.timezone)]),
        );
        const activeCountsByMallId = new Map<string, number>();
        for (const s of state.shops) {
          const st = s.status || 'ACTIVE';
          if (st !== 'ACTIVE' && st !== 'TEMPORARILY_CLOSED') continue;
          const mId = s.mallId || '';
          if (mId) activeCountsByMallId.set(mId, (activeCountsByMallId.get(mId) ?? 0) + 1);
        }
        const aliasMatchedCityIds = cityParam
          ? new Set(
              activeCities
                .filter(
                  (c) =>
                    c.name.toLowerCase() === cityParam ||
                    (c.displayName || '').toLowerCase() === cityParam ||
                    (c.slug || '').toLowerCase() === cityParam ||
                    (c.aliases || []).some((a) => a.toLowerCase() === cityParam),
                )
                .map((c) => c.id || c._id)
                .filter(Boolean),
            )
          : new Set<string>();
        const filtered = state.malls
          .map((m) => {
            const mallId = String(m.id || m._id || '');
            const timezone = m.cityId ? timezoneByCityId.get(m.cityId) : undefined;
            const openingStatus = evaluateOpeningStatus({
              now: evalNow,
              timezone,
              entityStatus: m.status,
              closureReason: m.closureReason,
              mallWeeklyHours: m.openingHours,
              mallExceptions: m.exceptions,
            });
            const directionsUrl = resolveMallDirectionsUrl(m);
            return {
              ...m,
              activeShopCount: activeCountsByMallId.get(mallId) ?? m.activeShopCount ?? 0,
              openingStatus,
              ...(directionsUrl ? { directionsUrl } : {}),
            };
          })
          .filter((m) => {
            const status = m.status || 'ACTIVE';
            if (!includeUnpublished) {
              if (!activeCityNames.has(m.city.toLowerCase())) return false;
              if (status !== 'ACTIVE' && status !== 'TEMPORARILY_CLOSED') return false;
            }
            if (cityIdParam && m.cityId !== cityIdParam) return false;
            if (cityParam && m.city.toLowerCase() !== cityParam && !(m.cityId && aliasMatchedCityIds.has(m.cityId))) {
              return false;
            }
            if (statusParam && status !== statusParam) return false;
            if (openNowParam && m.openingStatus?.status !== 'OPEN') return false;
            if (qParam) {
              const haystack = `${m.name} ${m.city} ${m.address || ''} ${m.addressDetails?.locality || ''}`.toLowerCase();
              if (!haystack.includes(qParam)) return false;
            }
            return true;
          })
          .sort((a, b) => {
            if (sortParam === 'stores') {
              const countDiff = (b.activeShopCount ?? 0) - (a.activeShopCount ?? 0);
              if (countDiff !== 0) return countDiff;
            }
            return (
              a.name.localeCompare(b.name) ||
              String(a.id || a._id || '').localeCompare(String(b.id || b._id || ''))
            );
          });

        if (pageParam !== null || limitParam !== null) {
          const parsedPage = pageParam !== null ? Number(pageParam) : 1;
          const parsedLimit = limitParam !== null ? Number(limitParam) : 20;
          if (
            !Number.isInteger(parsedPage) ||
            parsedPage < 1 ||
            !Number.isInteger(parsedLimit) ||
            parsedLimit < 1 ||
            parsedLimit > MAX_PAGE_LIMIT
          ) {
            return route.fulfill({ status: 400, json: { message: 'Invalid pagination query' } });
          }
          return route.fulfill({
            json: paginateArray(filtered, { page: parsedPage, limit: parsedLimit }),
          });
        }

        return route.fulfill({ json: filtered });
      }

      if (method === 'POST') {
        const fields = parseRequestFields(route.request());
        let addressDetails = undefined;
        if (fields.addressDetails) {
          try {
            addressDetails = JSON.parse(fields.addressDetails);
          } catch {
            /* ignore */
          }
        }
        const created: MallDTO = {
          id: `mall-${Date.now()}`,
          name: fields.name || 'New Mall',
          slug: (fields.name || 'new-mall').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          cityId: fields.cityId,
          city: fields.city || 'Gurugram',
          cityCode: Number(fields.cityCode || 101),
          description: fields.description || '',
          address: fields.address || '',
          addressDetails,
          mallImg: fields.__uploadedFilename ? 'assets/images/m1.jpg' : 'assets/images/m2.jpg',
          noOffloor: Number(fields.noOffloor || 1),
          status: (fields.status as MallDTO['status']) || 'ACTIVE',
          coverage: (fields.coverage as MallDTO['coverage']) || 'partial',
          ...(fields.openingHours ? { openingHours: JSON.parse(fields.openingHours) } : {}),
          ...(fields.exceptions ? { exceptions: JSON.parse(fields.exceptions) } : {}),
        };
        state.malls.push(created);
        return route.fulfill({
          status: 201,
          json: { msg: 'Mall Added', name: created.name, data: created },
        });
      }
    }

    const mallActionMatch = pathname.match(/^\/api\/v1\/malls?\/([^/]+)\/(archive|restore)$/);
    if (mallActionMatch && method === 'POST') {
      const [, mallId, action] = mallActionMatch;
      const existing = state.malls.find((m) => m.id === mallId || m._id === mallId);
      if (!existing) {
        return route.fulfill({ status: 404, json: { message: 'Mall not found' } });
      }
      if (action === 'archive') {
        existing.previousStatus = existing.status || 'ACTIVE';
        existing.status = 'ARCHIVED';
      } else {
        existing.status =
          existing.previousStatus && existing.previousStatus !== 'ARCHIVED'
            ? existing.previousStatus
            : 'ACTIVE';
        existing.previousStatus = undefined;
      }
      return route.fulfill({
        json: { msg: action === 'archive' ? 'Mall Archived' : 'Mall Restored', data: existing },
      });
    }

    const mallItemMatch = pathname.match(/^\/api\/v1\/malls?\/([^/]+)$/);
    if (mallItemMatch && method === 'GET') {
      const identifier = decodeURIComponent(mallItemMatch[1]);
      const cityParam = (reqUrl.searchParams.get('city') || '').toLowerCase();
      const includeUnpublished = reqUrl.searchParams.get('includeUnpublished') === 'true';
      const atParam = reqUrl.searchParams.get('at');
      const evalNow = atParam ? new Date(atParam) : new Date();

      const found = state.malls.find((m) => {
        const matchesIdOrSlug =
          (m.id || m._id) === identifier ||
          (m.slug || '').toLowerCase() === identifier.toLowerCase();
        if (!matchesIdOrSlug) return false;
        if (cityParam && m.city.toLowerCase() !== cityParam) return false;
        return true;
      });
      if (!found) {
        return route.fulfill({ status: 404, json: { message: 'Mall not found' } });
      }
      const parentCity = state.cities.find(
        (c) => (c.id || c._id) === found.cityId || c.name.toLowerCase() === found.city.toLowerCase(),
      );
      if (!includeUnpublished) {
        if (parentCity?.isActive === false) {
          return route.fulfill({ status: 404, json: { message: 'Mall not found' } });
        }
        const st = found.status || 'ACTIVE';
        if (st !== 'ACTIVE' && st !== 'TEMPORARILY_CLOSED') {
          return route.fulfill({ status: 404, json: { message: 'Mall not found' } });
        }
      }

      const activeMallShops = state.shops.filter((s) => {
        if (s.mallId !== (found.id || found._id)) return false;
        const st = s.status || 'ACTIVE';
        return st === 'ACTIVE' || st === 'TEMPORARILY_CLOSED';
      });
      const floorCounts: Record<string, number> = {};
      for (const s of activeMallShops) {
        const codes = s.floorCodes?.length
          ? Array.from(new Set(s.floorCodes.map(normalizeFloorCode)))
          : s.floorNo
            ? [normalizeFloorCode(s.floorNo)]
            : [];
        for (const c of codes) {
          floorCounts[c] = (floorCounts[c] ?? 0) + 1;
        }
      }
      const openingStatus = evaluateOpeningStatus({
        now: evalNow,
        timezone: parentCity?.timezone,
        entityStatus: found.status,
        closureReason: found.closureReason,
        mallWeeklyHours: found.openingHours,
        mallExceptions: found.exceptions,
      });
      const directionsUrl = resolveMallDirectionsUrl(found);
      return route.fulfill({
        json: {
          ...found,
          activeShopCount: activeMallShops.length,
          floorCounts,
          openingStatus,
          ...(directionsUrl ? { directionsUrl } : {}),
        },
      });
    }
    if (mallItemMatch && (method === 'PUT' || method === 'PATCH')) {
      const mallId = mallItemMatch[1];
      const fields = parseRequestFields(route.request()) as unknown as Record<string, unknown>;
      const existing = state.malls.find((m) => m.id === mallId || m._id === mallId);
      if (!existing) {
        return route.fulfill({ status: 404, json: { message: 'Mall not found' } });
      }
      if (Array.isArray(fields.floors)) {
        const nextFloors = (fields.floors as Array<{ code: string; name: string; order: number }>)
          .map((f) => ({ code: f.code.trim().toUpperCase(), name: f.name.trim(), order: Number(f.order) }))
          .sort((a, b) => a.order - b.order);
        const nextCodes = new Set(nextFloors.map((f) => f.code));
        const occupiedRemoved = new Set<string>();
        for (const shop of state.shops) {
          if (shop.mallId !== existing.id) continue;
          if (shop.status === 'ARCHIVED' || shop.status === 'PERMANENTLY_CLOSED') continue;
          const codes = shop.floorCodes?.length ? shop.floorCodes : shop.floorNo ? [shop.floorNo] : [];
          for (const c of codes) {
            if (!nextCodes.has(c.toUpperCase())) occupiedRemoved.add(c.toUpperCase());
          }
        }
        if (occupiedRemoved.size > 0) {
          return route.fulfill({
            status: 409,
            json: {
              message: `Cannot remove occupied floor(s): ${Array.from(occupiedRemoved).sort().join(', ')}`,
            },
          });
        }
        existing.floors = nextFloors;
        existing.noOffloor = nextFloors.length;
      }
      if (typeof fields.name === 'string') existing.name = fields.name;
      if (typeof fields.city === 'string') existing.city = fields.city;
      if (typeof fields.cityId === 'string') existing.cityId = fields.cityId;
      if (typeof fields.address === 'string') existing.address = fields.address;
      if (typeof fields.description === 'string') existing.description = fields.description;
      if (fields.noOffloor !== undefined) existing.noOffloor = Number(fields.noOffloor);
      if (typeof fields.coverage === 'string') existing.coverage = fields.coverage as MallDTO['coverage'];
      if (typeof fields.status === 'string') existing.status = fields.status as MallDTO['status'];
      const tryDecode = <T>(v: unknown): T | undefined => {
        if (typeof v === 'string') {
          try {
            return JSON.parse(v) as T;
          } catch {
            return undefined;
          }
        }
        return v as T | undefined;
      };
      const parsedMallHours = tryDecode<WeekdayScheduleDTO[]>(fields.openingHours);
      if (parsedMallHours !== undefined) existing.openingHours = parsedMallHours;
      const parsedMallExceptions = tryDecode<DatedExceptionDTO[]>(fields.exceptions);
      if (parsedMallExceptions !== undefined) existing.exceptions = parsedMallExceptions;
      if (fields.closureReason === null || fields.closureReason === '') {
        delete existing.closureReason;
      } else if (typeof fields.closureReason === 'string') {
        existing.closureReason = fields.closureReason;
      }
      if (fields.reopenAt === null || fields.reopenAt === '') {
        delete existing.reopenAt;
      } else if (typeof fields.reopenAt === 'string') {
        existing.reopenAt = fields.reopenAt;
      }
      if (fields.status === 'ACTIVE' && fields.closureReason === undefined && fields.reopenAt === undefined) {
        delete existing.closureReason;
        delete existing.reopenAt;
      }
      return route.fulfill({
        json: { msg: 'Mall Updated', data: existing },
      });
    }

    if (pathname === '/api/v1/categories' || pathname === '/api/v1/category') {
      if (method === 'GET') {
        const includeInactive = reqUrl.searchParams.get('includeInactive') === 'true';
        const q = (reqUrl.searchParams.get('q') || '').trim().toLowerCase();
        const filtered = state.categories.filter((c) => {
          if (!includeInactive && c.isActive === false) return false;
          if (!q) return true;
          return (
            c.name.toLowerCase().includes(q) ||
            c.slug.toLowerCase().includes(q) ||
            (c.aliases || []).some((a) => a.toLowerCase().includes(q))
          );
        });
        return route.fulfill({ json: filtered });
      }
      if (method === 'POST') {
        const body = route.request().postDataJSON() as Partial<CategoryDTO>;
        const name = (body.name || '').trim();
        const slug = (body.slug || name).toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const created: CategoryDTO = {
          id: `cat-${Date.now()}`,
          name,
          slug,
          aliases: body.aliases || [],
          parentId: body.parentId || null,
          icon: body.icon,
          isActive: body.isActive !== false,
        };
        state.categories.push(created);
        return route.fulfill({ status: 201, json: { msg: 'Category Added', name, data: created } });
      }
    }

    const catArchiveMatch = pathname.match(/^\/api\/v1\/categor(?:y|ies)\/([^/]+)\/(archive|restore)$/);
    if (catArchiveMatch && method === 'POST') {
      const [, catId, action] = catArchiveMatch;
      const target = state.categories.find((c) => c.id === catId || c._id === catId);
      if (!target) return route.fulfill({ status: 404, json: { message: 'Category not found' } });

      if (action === 'restore') {
        target.isActive = true;
        return route.fulfill({ json: { msg: 'Category Restored', data: target } });
      }

      const body = (route.request().postDataJSON() || {}) as { reassignToCategoryId?: string };
      const hasChildren = state.categories.some((c) => c.parentId === target.id && c.isActive !== false);
      const isReferenced =
        target.slug === 'sports-shoes' ||
        state.shops.some((s) => (s.shopType || '').toLowerCase() === target.name.toLowerCase());
      if ((hasChildren || isReferenced) && !body.reassignToCategoryId) {
        return route.fulfill({
          status: 409,
          json: {
            message: `Category "${target.name}" has active references; specify reassignToCategoryId`,
          },
        });
      }
      target.isActive = false;
      return route.fulfill({
        json: {
          msg: 'Category Retired',
          data: target,
          reassignedChildren: hasChildren ? 1 : 0,
          reassignedShops: isReferenced ? 1 : 0,
        },
      });
    }

    const catItemMatch = pathname.match(/^\/api\/v1\/categor(?:y|ies)\/([^/]+)$/);
    if (catItemMatch && (method === 'PUT' || method === 'PATCH')) {
      const catId = catItemMatch[1];
      const target = state.categories.find((c) => c.id === catId || c._id === catId);
      if (!target) return route.fulfill({ status: 404, json: { message: 'Category not found' } });
      const body = route.request().postDataJSON() as Partial<CategoryDTO>;
      if (body.parentId !== undefined && wouldCreateCategoryCycle(state.categories, catId, body.parentId)) {
        return route.fulfill({
          status: 400,
          json: { message: 'Cannot set a descendant category as parent (cycle detected)' },
        });
      }
      Object.assign(target, body);
      return route.fulfill({ json: { msg: 'Category Updated', data: target } });
    }

    if (pathname === '/api/v1/brands' || pathname === '/api/v1/brand') {
      if (method === 'GET') {
        const includeInactive = reqUrl.searchParams.get('includeInactive') === 'true';
        const q = (reqUrl.searchParams.get('q') || '').trim().toLowerCase();
        const filtered = state.brands.filter((b) => {
          if (!includeInactive && b.isActive === false) return false;
          if (!q) return true;
          return (
            b.name.toLowerCase().includes(q) ||
            b.slug.toLowerCase().includes(q) ||
            (b.aliases || []).some((a) => a.toLowerCase().includes(q))
          );
        });
        return route.fulfill({ json: filtered });
      }
      if (method === 'POST') {
        const body = route.request().postDataJSON() as Partial<BrandDTO>;
        const name = (body.name || '').trim();
        const slug = (body.slug || name).toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const created: BrandDTO = {
          id: `brand-${Date.now()}`,
          name,
          slug,
          aliases: body.aliases || [],
          logo: body.logo || 'assets/images/b2.jpg',
          website: body.website,
          description: body.description,
          defaultCategoryIds: body.defaultCategoryIds || [],
          isActive: body.isActive !== false,
        };
        state.brands.push(created);
        return route.fulfill({ status: 201, json: { msg: 'Brand Added', name, data: created } });
      }
    }

    const cityBrandBranchesMatch = pathname.match(
      /^\/api\/v1\/cit(?:y|ies)\/([^/]+)\/brands\/([^/]+)\/shops$/,
    );
    if (cityBrandBranchesMatch && method === 'GET') {
      const cityIdentifier = decodeURIComponent(cityBrandBranchesMatch[1]);
      const brandIdentifier = decodeURIComponent(cityBrandBranchesMatch[2]);
      const cityNorm = cityIdentifier.trim().toLowerCase();
      const citySlug = normalizeSlug(cityIdentifier);

      const cityDoc = state.cities.find(
        (c) =>
          (c.id || c._id) === cityIdentifier ||
          String(c.cityCode) === cityIdentifier ||
          normalizeSlug(c.slug || c.name) === citySlug ||
          c.name.toLowerCase() === cityNorm ||
          (c.aliases || []).some((a) => a.toLowerCase() === cityNorm),
      );
      if (!cityDoc || cityDoc.isActive === false) {
        return route.fulfill({ status: 404, json: { message: 'City not found' } });
      }

      const brandSlugNorm = normalizeSlug(brandIdentifier);
      const brandNorm = brandIdentifier.trim().toLowerCase();
      const brandDoc = state.brands.find(
        (b) =>
          b.isActive !== false &&
          ((b.id || b._id) === brandIdentifier ||
            normalizeSlug(b.slug) === brandSlugNorm ||
            b.name.toLowerCase() === brandNorm ||
            (b.aliases || []).some((a) => a.toLowerCase() === brandNorm)),
      );
      if (!brandDoc) {
        return route.fulfill({ status: 404, json: { message: 'Brand not found' } });
      }

      const visibleMalls = state.malls.filter((m) => {
        const matchesCity =
          (m.cityId && m.cityId === (cityDoc.id || cityDoc._id)) ||
          m.city.toLowerCase() === cityDoc.name.toLowerCase();
        const st = m.status || 'ACTIVE';
        return matchesCity && (st === 'ACTIVE' || st === 'TEMPORARILY_CLOSED');
      });
      const mallById = new Map(visibleMalls.map((m) => [m.id || m._id || m.name, m]));
      const brandTerms = new Set(
        [brandDoc.name, ...(brandDoc.aliases || [])].map((t) => t.trim().toLowerCase()),
      );

      const branches = state.shops
        .filter((shop) => {
          const mall = mallById.get(shop.mallId || shop.mallName);
          if (!mall) return false;
          const st = shop.status || 'ACTIVE';
          if (st !== 'ACTIVE' && st !== 'TEMPORARILY_CLOSED') return false;
          if (shop.brandId) {
            return shop.brandId === (brandDoc.id || brandDoc._id);
          }
          return brandTerms.has(shop.name.trim().toLowerCase());
        })
        .map((shop) => {
          const mall = mallById.get(shop.mallId || shop.mallName)!;
          const directionsUrl = resolveMallDirectionsUrl(mall);
          const openingStatus = evaluateOpeningStatus({
            now: new Date(),
            timezone: cityDoc.timezone,
            entityStatus: shop.status,
            mallStatus: mall.status,
            closureReason: shop.closureReason ?? mall.closureReason,
            hoursMode: shop.hoursMode,
            outletWeeklyHours: shop.openingHours,
            outletExceptions: shop.exceptions,
            mallWeeklyHours: mall.openingHours,
            mallExceptions: mall.exceptions,
          });
          return {
            shop: { ...shop, openingStatus },
            mall: {
              id: mall.id || mall._id,
              name: mall.name,
              slug: mall.slug,
              address: mall.address,
              status: mall.status,
              ...(directionsUrl ? { directionsUrl } : {}),
            },
          };
        })
        .sort((a, b) => a.mall.name.localeCompare(b.mall.name));

      return route.fulfill({
        json: {
          city: cityDoc,
          brand: brandDoc,
          branches,
        },
      });
    }

    const brandArchiveMatch = pathname.match(/^\/api\/v1\/brands?\/([^/]+)\/(archive|restore)$/);
    if (brandArchiveMatch && method === 'POST') {
      const [, brandId, action] = brandArchiveMatch;
      const target = state.brands.find((b) => b.id === brandId || b._id === brandId);
      if (!target) return route.fulfill({ status: 404, json: { message: 'Brand not found' } });
      target.isActive = action === 'restore';
      return route.fulfill({
        json: { msg: action === 'archive' ? 'Brand Archived' : 'Brand Restored', data: target },
      });
    }

    const brandItemMatch = pathname.match(/^\/api\/v1\/brands?\/([^/]+)$/);
    if (brandItemMatch && (method === 'PUT' || method === 'PATCH')) {
      const brandId = brandItemMatch[1];
      const target = state.brands.find((b) => b.id === brandId || b._id === brandId);
      if (!target) return route.fulfill({ status: 404, json: { message: 'Brand not found' } });
      const body = route.request().postDataJSON() as Record<string, unknown>;
      for (const [k, v] of Object.entries(body)) {
        if (v === null) {
          delete (target as unknown as Record<string, unknown>)[k];
        } else {
          (target as unknown as Record<string, unknown>)[k] = v;
        }
      }
      return route.fulfill({ json: { msg: 'Brand Updated', data: target } });
    }

    const shopActionMatch = pathname.match(/^\/api\/v1\/shops?\/([^/]+)\/(archive|restore)$/);
    if (shopActionMatch && method === 'POST') {
      const [, shopId, action] = shopActionMatch;
      const existing = state.shops.find((s) => s.id === shopId || s._id === shopId);
      if (!existing) {
        return route.fulfill({ status: 404, json: { message: 'Shop not found' } });
      }
      if (action === 'archive') {
        existing.previousStatus = existing.status || 'ACTIVE';
        existing.status = 'ARCHIVED';
      } else {
        existing.status =
          existing.previousStatus && existing.previousStatus !== 'ARCHIVED'
            ? existing.previousStatus
            : 'ACTIVE';
        existing.previousStatus = undefined;
      }
      pushAudit({
        entityType: 'Shop',
        entityId: String(existing.id || shopId),
        entityName: existing.name,
        action: action === 'archive' ? 'ARCHIVE' : 'RESTORE',
        summary: `${action === 'archive' ? 'Archived' : 'Restored'} outlet ${existing.name}`,
      });
      return route.fulfill({
        json: { msg: action === 'archive' ? 'Shop Archived' : 'Shop Restored', data: existing },
      });
    }

    const shopItemMatch = pathname.match(/^\/api\/v1\/shops?\/([^/]+)$/);
    if (shopItemMatch && method === 'GET') {
      const shopId = decodeURIComponent(shopItemMatch[1]);
      const mallIdParam = reqUrl.searchParams.get('mallId') || '';
      const includeUnpublished = reqUrl.searchParams.get('includeUnpublished') === 'true';
      const atParam = reqUrl.searchParams.get('at');
      const evalNow = atParam ? new Date(atParam) : new Date();

      const matching = state.shops.filter((s) => {
        const idMatch =
          s.id === shopId ||
          s._id === shopId ||
          (s.slug || '').toLowerCase() === shopId.toLowerCase();
        if (!idMatch) return false;
        if (mallIdParam && s.mallId !== mallIdParam && (s.id || s._id) !== shopId) return false;
        return true;
      });
      if (matching.length > 1) {
        return route.fulfill({
          status: 409,
          json: { message: `Multiple outlets match slug "${shopId}"; specify mallId` },
        });
      }
      const existing = matching[0];
      if (!existing) {
        return route.fulfill({ status: 404, json: { message: 'Shop not found' } });
      }
      const mall = state.malls.find(
        (m) => (m.id || m._id) === existing.mallId || m.name === existing.mallName,
      );
      const parentCity = mall
        ? state.cities.find(
            (c) => (c.id || c._id) === mall.cityId || c.name.toLowerCase() === mall.city.toLowerCase(),
          )
        : undefined;
      if (!includeUnpublished) {
        const shopSt = existing.status || 'ACTIVE';
        const mallSt = mall?.status || 'ACTIVE';
        if (
          (shopSt !== 'ACTIVE' && shopSt !== 'TEMPORARILY_CLOSED') ||
          (mallSt !== 'ACTIVE' && mallSt !== 'TEMPORARILY_CLOSED') ||
          parentCity?.isActive === false
        ) {
          return route.fulfill({ status: 404, json: { message: 'Shop not found' } });
        }
      }
      const brand = existing.brandId
        ? state.brands.find((b) => (b.id || b._id) === existing.brandId)
        : undefined;
      const directionsUrl = mall ? resolveMallDirectionsUrl(mall) : undefined;
      const openingStatus = evaluateOpeningStatus({
        now: evalNow,
        timezone: parentCity?.timezone,
        entityStatus: existing.status,
        mallStatus: mall?.status,
        closureReason: existing.closureReason ?? mall?.closureReason,
        hoursMode: existing.hoursMode,
        outletWeeklyHours: existing.openingHours,
        outletExceptions: existing.exceptions,
        mallWeeklyHours: mall?.openingHours,
        mallExceptions: mall?.exceptions,
      });
      return route.fulfill({
        json: {
          shop: { ...existing, openingStatus },
          ...(mall ? { mall } : {}),
          ...(brand ? { brand } : {}),
          ...(directionsUrl ? { directionsUrl } : {}),
        },
      });
    }

    if (shopItemMatch && (method === 'PUT' || method === 'PATCH')) {
      const shopId = shopItemMatch[1];
      const existing = state.shops.find((s) => s.id === shopId || s._id === shopId);
      if (!existing) {
        return route.fulfill({ status: 404, json: { message: 'Shop not found' } });
      }
      const rawFields = parseRequestFields(route.request()) as Record<string, unknown>;
      const tryParse = <T>(val: unknown): T | undefined => {
        if (typeof val === 'string') {
          try {
            return JSON.parse(val) as T;
          } catch {
            return undefined;
          }
        }
        return val as T | undefined;
      };

      const targetMall =
        (rawFields.mallId
          ? state.malls.find((m) => (m.id || m._id) === String(rawFields.mallId))
          : undefined) ||
        state.malls.find((m) => (m.id || m._id) === existing.mallId) ||
        state.malls.find((m) => m.name === existing.mallName);

      const parsedFloorCodes = tryParse<string[]>(rawFields.floorCodes);
      if (parsedFloorCodes && targetMall) {
        const validFloors = new Set(
          (targetMall.floors && targetMall.floors.length > 0
            ? targetMall.floors
            : buildDefaultFloors(targetMall.noOffloor || 1)
          ).map((f) => normalizeFloorCode(f.code)),
        );
        const normalized = parsedFloorCodes.map(normalizeFloorCode);
        const bad = normalized.filter((c) => !validFloors.has(c));
        if (bad.length > 0) {
          return route.fulfill({
            status: 400,
            json: { message: `Invalid floor code(s) for ${targetMall.name}: ${bad.join(', ')}` },
          });
        }
        existing.floorCodes = normalized;
        existing.floorNo = normalized[0];
      }

      const parsedOfferings = tryParse<ShopOfferingDTO[]>(rawFields.offerings);
      if (parsedOfferings) {
        existing.offerings = parsedOfferings.map((o) => {
          const cat = state.categories.find(
            (c) => (c.id || c._id) === o.categoryId || c.slug === o.categoryId,
          );
          return {
            categoryId: o.categoryId,
            categorySlug: o.categorySlug || cat?.slug,
            categoryName: o.categoryName || cat?.name,
            audiences: o.audiences || [],
          };
        });
      }

      const parsedContact = tryParse<ShopDTO['contact']>(rawFields.contact);
      if (parsedContact !== undefined) {
        existing.contact = parsedContact;
      }
      const parsedCuisines = tryParse<string[]>(rawFields.cuisineIds);
      if (parsedCuisines !== undefined) {
        existing.cuisineIds = parsedCuisines.map((c) => c.trim().toLowerCase()).filter(Boolean);
      }

      if (targetMall && rawFields.mallId) {
        existing.mallId = targetMall.id || targetMall._id;
        existing.mallName = targetMall.name;
        existing.city = targetMall.city;
      }
      if (typeof rawFields.name === 'string') existing.name = rawFields.name;
      if (typeof rawFields.shopNumber === 'string') existing.shopNumber = rawFields.shopNumber;
      if (typeof rawFields.zone === 'string') existing.zone = rawFields.zone;
      if (typeof rawFields.shopType === 'string') existing.shopType = rawFields.shopType;
      if (typeof rawFields.contactNumber === 'string') existing.contactNumber = rawFields.contactNumber;
      if (typeof rawFields.description === 'string') existing.description = rawFields.description;
      if (typeof rawFields.status === 'string') existing.status = rawFields.status as ShopDTO['status'];
      if (typeof rawFields.hoursMode === 'string') existing.hoursMode = rawFields.hoursMode as HoursMode;
      const parsedShopHours = tryParse<WeekdayScheduleDTO[]>(rawFields.openingHours);
      if (parsedShopHours !== undefined) existing.openingHours = parsedShopHours;
      const parsedShopEx = tryParse<DatedExceptionDTO[]>(rawFields.exceptions);
      if (parsedShopEx !== undefined) existing.exceptions = parsedShopEx;
      if (rawFields.closureReason === null || rawFields.closureReason === '') {
        delete existing.closureReason;
      } else if (typeof rawFields.closureReason === 'string') {
        existing.closureReason = rawFields.closureReason;
      }
      if (rawFields.reopenAt === null || rawFields.reopenAt === '') {
        delete existing.reopenAt;
      } else if (typeof rawFields.reopenAt === 'string') {
        existing.reopenAt = rawFields.reopenAt;
      }
      if (
        rawFields.status === 'ACTIVE' &&
        rawFields.closureReason === undefined &&
        rawFields.reopenAt === undefined
      ) {
        delete existing.closureReason;
        delete existing.reopenAt;
      }
      const prevStatus = existing.status;
      const prevMall = existing.mallId;
      const prevFloors = (existing.floorCodes || []).join(',');
      if (rawFields.__uploadedFilename) existing.shopImg = 'assets/images/m2.jpg';

      const action: AuditAction =
        existing.status === 'TEMPORARILY_CLOSED' && prevStatus !== 'TEMPORARILY_CLOSED'
          ? 'TEMP_CLOSE'
          : prevStatus === 'TEMPORARILY_CLOSED' && existing.status === 'ACTIVE'
            ? 'REOPEN'
            : existing.mallId !== prevMall || (existing.floorCodes || []).join(',') !== prevFloors
              ? 'MOVE'
              : 'UPDATE';
      pushAudit({
        entityType: 'Shop',
        entityId: String(existing.id || shopId),
        entityName: existing.name,
        action,
        summary: `${action} outlet ${existing.name}`,
      });

      return route.fulfill({ json: { msg: 'Shop Updated', data: existing } });
    }

    if (pathname === '/api/v1/shop' || pathname === '/api/v1/shops') {
      if (method === 'POST') {
        const rawFields = parseRequestFields(route.request()) as Record<string, unknown>;
        const tryParse = <T>(val: unknown): T | undefined => {
          if (typeof val === 'string') {
            try {
              return JSON.parse(val) as T;
            } catch {
              return undefined;
            }
          }
          return val as T | undefined;
        };

        const targetMall =
          state.malls.find((m) => (m.id || m._id) === String(rawFields.mallId || '')) ||
          state.malls.find((m) => m.name.toLowerCase() === String(rawFields.mallName || '').toLowerCase());
        if (!targetMall) {
          return route.fulfill({ status: 404, json: { message: 'Target mall not found' } });
        }

        const parsedFloorCodes = tryParse<string[]>(rawFields.floorCodes) ||
          (rawFields.floorNo ? [normalizeFloorCode(String(rawFields.floorNo))] : ['G']);
        const validFloors = new Set(
          (targetMall.floors && targetMall.floors.length > 0
            ? targetMall.floors
            : buildDefaultFloors(targetMall.noOffloor || 1)
          ).map((f) => normalizeFloorCode(f.code)),
        );
        const bad = parsedFloorCodes.filter((c) => !validFloors.has(normalizeFloorCode(c)));
        if (bad.length > 0) {
          return route.fulfill({
            status: 400,
            json: { message: `Invalid floor code(s) for ${targetMall.name}: ${bad.join(', ')}` },
          });
        }

        const parsedOfferings = (tryParse<ShopOfferingDTO[]>(rawFields.offerings) || []).map((o) => {
          const cat = state.categories.find(
            (c) => (c.id || c._id) === o.categoryId || c.slug === o.categoryId,
          );
          return {
            categoryId: o.categoryId,
            categorySlug: o.categorySlug || cat?.slug,
            categoryName: o.categoryName || cat?.name,
            audiences: o.audiences || [],
          };
        });

        const name = String(rawFields.name || 'New Outlet');
        const created: ShopDTO = {
          id: `shop-${Date.now()}`,
          name,
          slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          city: targetMall.city,
          mallId: targetMall.id || targetMall._id,
          mallName: targetMall.name,
          brandId: rawFields.brandId ? String(rawFields.brandId) : undefined,
          shopNumber: typeof rawFields.shopNumber === 'string' ? rawFields.shopNumber : undefined,
          floorCodes: parsedFloorCodes.map(normalizeFloorCode),
          floorNo: normalizeFloorCode(parsedFloorCodes[0] || 'G'),
          zone: typeof rawFields.zone === 'string' ? rawFields.zone : undefined,
          offerings: parsedOfferings,
          cuisineIds: (tryParse<string[]>(rawFields.cuisineIds) || [])
            .map((c) => c.trim().toLowerCase())
            .filter(Boolean),
          shopType: String(rawFields.shopType || parsedOfferings[0]?.categoryName || 'General'),
          contact: tryParse<ShopDTO['contact']>(rawFields.contact),
          contactNumber: typeof rawFields.contactNumber === 'string' ? rawFields.contactNumber : undefined,
          description: String(rawFields.description || ''),
          shopImg: rawFields.__uploadedFilename ? 'assets/images/m1.jpg' : 'assets/images/m2.jpg',
          status: (rawFields.status as ShopDTO['status']) || 'ACTIVE',
          ...(typeof rawFields.closureReason === 'string' && rawFields.closureReason
            ? { closureReason: rawFields.closureReason }
            : {}),
          ...(typeof rawFields.reopenAt === 'string' && rawFields.reopenAt
            ? { reopenAt: rawFields.reopenAt }
            : {}),
        };
        state.shops.push(created);
        pushAudit({
          entityType: 'Shop',
          entityId: String(created.id),
          entityName: created.name,
          action: 'CREATE',
          summary: `Created outlet ${created.name}`,
        });
        return route.fulfill({ status: 201, json: { msg: 'Shop Added', data: created } });
      }

      const mallId = reqUrl.searchParams.get('mallId');
      const cityIdParam = reqUrl.searchParams.get('cityId') || '';
      const cityParam = (reqUrl.searchParams.get('city') || '').toLowerCase();
      const mallName = (reqUrl.searchParams.get('mallName') || '').toLowerCase();
      const splitMulti = (keys: string[]) =>
        keys
          .flatMap((k) => reqUrl.searchParams.getAll(k))
          .flatMap((v) => v.split(','))
          .map((v) => v.trim())
          .filter((v) => v.length > 0 && v.toUpperCase() !== 'ALL');

      const floorTerms = splitMulti(['floor', 'floorNo']).map(normalizeFloorCode);
      const categoryTerms = splitMulti(['category', 'shopType']);
      const audienceTerms = splitMulti(['audience'])
        .map((a) => a.toUpperCase())
        .filter((a): a is AudienceCode => (AUDIENCE_CODES as readonly string[]).includes(a));
      const cuisineTerms = splitMulti(['cuisine']).map((c) => c.toLowerCase());
      const statusParam = reqUrl.searchParams.get('status') || '';
      const qParam = (reqUrl.searchParams.get('q') || '').trim().toLowerCase();
      const openNowParam = reqUrl.searchParams.get('openNow') === 'true';
      const atParam = reqUrl.searchParams.get('at');
      const evalNow = atParam ? new Date(atParam) : new Date();
      const includeUnpublished = reqUrl.searchParams.get('includeUnpublished') === 'true';
      const pageParam = reqUrl.searchParams.get('page');
      const limitParam = reqUrl.searchParams.get('limit');

      const mallById = new Map(state.malls.map((m) => [String(m.id || m._id), m]));
      const cityById = new Map(state.cities.map((c) => [String(c.id || c._id), c]));

      const expandedCats = expandCategoryFilterSet(
        state.categories.filter((c) => c.isActive !== false),
        categoryTerms,
      );
      const expandedCategoryIds = new Set(expandedCats.categoryIds);
      const expandedCategorySlugs = new Set(
        [...expandedCats.categorySlugs, ...categoryTerms.map((t) => normalizeSlug(t))].filter(Boolean),
      );
      const expandedCategoryNames = new Set(
        [...expandedCats.categoryNames, ...categoryTerms].map((t) => t.trim().toLowerCase()),
      );

      const activeCities = new Set(
        state.cities.filter((c) => c.isActive !== false).map((c) => c.name.toLowerCase()),
      );
      const activeMallIds = new Set(
        state.malls
          .filter((m) => (m.status || 'ACTIVE') === 'ACTIVE' || m.status === 'TEMPORARILY_CLOSED')
          .map((m) => m.id || m._id),
      );

      const filtered = state.shops
        .map((shop) => {
          const parentMall = shop.mallId ? mallById.get(shop.mallId) : undefined;
          const parentCity = parentMall?.cityId
            ? cityById.get(parentMall.cityId)
            : state.cities.find((c) => c.name.toLowerCase() === shop.city.toLowerCase());
          const openingStatus = evaluateOpeningStatus({
            now: evalNow,
            timezone: parentCity?.timezone,
            entityStatus: shop.status,
            mallStatus: parentMall?.status,
            closureReason: shop.closureReason ?? parentMall?.closureReason,
            hoursMode: shop.hoursMode,
            outletWeeklyHours: shop.openingHours,
            outletExceptions: shop.exceptions,
            mallWeeklyHours: parentMall?.openingHours,
            mallExceptions: parentMall?.exceptions,
          });
          const directionsUrl = resolveMallDirectionsUrl(parentMall);
          return {
            ...shop,
            openingStatus,
            ...(directionsUrl ? { directionsUrl } : {}),
          };
        })
        .filter((shop) => {
          if (!includeUnpublished) {
            if (!activeCities.has(shop.city.toLowerCase())) return false;
            if (shop.mallId && !activeMallIds.has(shop.mallId)) return false;
            const st = shop.status || 'ACTIVE';
            if (st !== 'ACTIVE' && st !== 'TEMPORARILY_CLOSED') return false;
          }
          if (mallId && shop.mallId !== mallId) return false;
          if (cityIdParam) {
            const parentMall = shop.mallId ? mallById.get(shop.mallId) : undefined;
            if (parentMall?.cityId && parentMall.cityId !== cityIdParam) return false;
          }
          if (cityParam && shop.city.toLowerCase() !== cityParam) return false;
          if (mallName && shop.mallName.toLowerCase() !== mallName) return false;
          if (floorTerms.length > 0) {
            const floors = (shop.floorCodes || [shop.floorNo]).filter(Boolean).map(normalizeFloorCode);
            if (!floorTerms.some((code) => floors.includes(code))) return false;
          }

          const offerings = shop.offerings || [];
          const matchesOfferingCategory = (o: ShopOfferingDTO) =>
            expandedCategoryIds.has(String(o.categoryId || '')) ||
            expandedCategorySlugs.has(normalizeSlug(o.categorySlug || '')) ||
            expandedCategoryNames.has((o.categoryName || '').trim().toLowerCase());
          const matchesOfferingAudience = (o: ShopOfferingDTO) =>
            (o.audiences || []).some((a) => audienceTerms.includes(a));

          if (categoryTerms.length > 0 && audienceTerms.length > 0) {
            if (!offerings.some((o) => matchesOfferingCategory(o) && matchesOfferingAudience(o))) {
              return false;
            }
          } else if (categoryTerms.length > 0) {
            const typeMatches =
              offerings.length === 0 &&
              expandedCategoryNames.has((shop.shopType || '').trim().toLowerCase());
            const offMatches = offerings.some(matchesOfferingCategory);
            if (!typeMatches && !offMatches) return false;
          } else if (audienceTerms.length > 0) {
            if (!offerings.some(matchesOfferingAudience)) return false;
          }

          if (cuisineTerms.length > 0) {
            const cList = (shop.cuisineIds || []).map((c) => c.toLowerCase());
            if (!cuisineTerms.some((term) => cList.includes(term))) return false;
          }
          if (statusParam) {
            const st = shop.status || 'ACTIVE';
            if (st !== statusParam) return false;
          }
          if (openNowParam && shop.openingStatus?.status !== 'OPEN') return false;
          if (qParam) {
            const haystack = `${shop.name} ${shop.shopNumber || ''} ${shop.description || ''} ${shop.shopType || ''} ${shop.mallName} ${(shop.floorCodes || []).join(' ')}`.toLowerCase();
            if (!haystack.includes(qParam)) return false;
          }
          return true;
        })
        .sort(
          (a, b) =>
            a.name.localeCompare(b.name) ||
            String(a.id || a._id || '').localeCompare(String(b.id || b._id || '')),
        );

      if (pageParam !== null || limitParam !== null) {
        const parsedPage = pageParam !== null ? Number(pageParam) : 1;
        const parsedLimit = limitParam !== null ? Number(limitParam) : 20;
        if (
          !Number.isInteger(parsedPage) ||
          parsedPage < 1 ||
          !Number.isInteger(parsedLimit) ||
          parsedLimit < 1 ||
          parsedLimit > MAX_PAGE_LIMIT
        ) {
          return route.fulfill({ status: 400, json: { message: 'Invalid pagination query' } });
        }
        return route.fulfill({
          json: paginateArray(filtered, { page: parsedPage, limit: parsedLimit }),
        });
      }

      return route.fulfill({ json: filtered });
    }

    const importTemplateMatch = pathname.match(/^\/api\/v1\/imports\/malls\/([^/]+)\/template$/);
    if (importTemplateMatch && method === 'GET') {
      const mallId = importTemplateMatch[1];
      const format = reqUrl.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';
      const mall = state.malls.find((m) => (m.id || m._id) === mallId);
      if (!mall) return route.fulfill({ status: 404, json: { message: 'Target mall not found' } });
      const mallSlug = mall.slug || mall.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const mallShops = state.shops.filter(
        (s) => s.mallId === (mall.id || mall._id) && s.status !== 'ARCHIVED',
      );
      const headers = [
        'externalKey',
        'mallSlug',
        'name',
        'brandSlug',
        'shopNumber',
        'floorCodes',
        'zone',
        'categorySlugs',
        'audiences',
        'phone',
        'email',
        'status',
        'hoursOverride',
        'description',
      ];
      const csvRows = [
        headers.join(','),
        ...mallShops.map((s) => {
          const extKey = s.externalKey || `${mallSlug}-${s.slug || s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
          const floors = (s.floorCodes?.length ? s.floorCodes : [s.floorNo || 'G']).join(';');
          const cats =
            s.offerings?.length
              ? s.offerings.map((o) => o.categorySlug || o.categoryName || o.categoryId).join(';')
              : (s.shopType || 'clothing').toLowerCase().replace(/[^a-z0-9]+/g, '-');
          const auds = Array.from(new Set((s.offerings || []).flatMap((o) => o.audiences || []))).join(';');
          return [
            extKey,
            mallSlug,
            s.name,
            '',
            s.shopNumber || '',
            floors,
            s.zone || '',
            cats,
            auds,
            s.contact?.phone || s.contactNumber || '',
            s.contact?.email || '',
            s.status || 'ACTIVE',
            '',
            s.description || '',
          ]
            .map(csvCell)
            .join(',');
        }),
      ].join('\r\n');

      return route.fulfill({
        status: 200,
        headers: {
          'Content-Type':
            format === 'csv'
              ? 'text/csv; charset=utf-8'
              : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${mallSlug}-outlets-template.${format}"`,
        },
        body: Buffer.from(csvRows, 'utf8'),
      });
    }

    const importActionMatch = pathname.match(/^\/api\/v1\/imports\/malls\/([^/]+)\/(preview|commit)$/);
    if (importActionMatch && method === 'POST') {
      const [, mallId, action] = importActionMatch;
      const mall = state.malls.find((m) => (m.id || m._id) === mallId);
      if (!mall) return route.fulfill({ status: 404, json: { message: 'Target mall not found' } });
      const mallSlug = mall.slug || mall.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const validFloors = new Set(
        (mall.floors?.length ? mall.floors : buildDefaultFloors(mall.noOffloor || 1)).map((f) =>
          normalizeFloorCode(f.code),
        ),
      );
      const csvText = parseUploadedFileBody(route.request());
      const lines = csvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const headers = splitCsvLine(lines[0] || '');
      const idx = (col: string) => headers.findIndex((h) => h.toLowerCase() === col.toLowerCase());

      const mallShops = state.shops.filter((s) => s.mallId === (mall.id || mall._id));
      const shopByExtKey = new Map<string, ShopDTO>();
      for (const s of mallShops) {
        const key = s.externalKey || `${mallSlug}-${s.slug || s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
        shopByExtKey.set(key.toLowerCase(), s);
      }

      const previewRows: ImportPreviewRowDTO[] = [];
      const issues: ImportRowIssueDTO[] = [];
      let createCount = 0;
      let updateCount = 0;
      let unchangedCount = 0;
      let errorCount = 0;

      interface PendingCommitItem {
        status: 'CREATE' | 'UPDATE';
        existing?: ShopDTO;
        extKey: string;
        name: string;
        shopNumber: string;
        floorCodes: string[];
        zone: string;
        offerings: ShopOfferingDTO[];
        phone: string;
        email: string;
        shopStatus: ShopDTO['status'];
        description: string;
      }
      const pending: PendingCommitItem[] = [];

      for (let i = 1; i < lines.length; i += 1) {
        const cells = splitCsvLine(lines[i]);
        const get = (col: string) => {
          const c = idx(col);
          return c >= 0 ? (cells[c] || '').trim() : '';
        };
        const rowNumber = i + 1;
        const extKey = get('externalKey');
        const rowMallSlug = get('mallSlug');
        const name = get('name');
        const shopNumber = get('shopNumber');
        const floorCodes = get('floorCodes')
          .split(/[;,]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map(normalizeFloorCode);
        const zone = get('zone');
        const catSlugs = get('categorySlugs')
          .split(/[;,]/)
          .map((s) => s.trim())
          .filter(Boolean);
        const auds = get('audiences')
          .split(/[;,]/)
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean) as AudienceCode[];
        const phone = get('phone');
        const email = get('email');
        const shopStatus = (get('status') || 'ACTIVE') as ShopDTO['status'];
        const hoursOverride = get('hoursOverride');
        const description = get('description') || `${name} at ${mall.name}`;

        const errs: string[] = [];
        if (!extKey) errs.push('externalKey is required');
        if (!name) errs.push('name is required');
        if (rowMallSlug && rowMallSlug.toLowerCase() !== mallSlug) {
          errs.push(`Row targets "${rowMallSlug}" instead of "${mall.name}"`);
        }
        const badFloors = floorCodes.filter((f) => !validFloors.has(f));
        if (floorCodes.length === 0) errs.push('floorCodes required');
        else if (badFloors.length > 0) errs.push(`Unknown floor code(s): ${badFloors.join(', ')}`);

        const badAud = auds.filter((a) => !(AUDIENCE_CODES as readonly string[]).includes(a));
        if (badAud.length > 0) errs.push(`Invalid audiences: ${badAud.join(', ')}`);

        const offerings: ShopOfferingDTO[] = [];
        for (const cSlug of catSlugs) {
          const cat = state.categories.find(
            (c) => c.slug === cSlug.toLowerCase() || c.name.toLowerCase() === cSlug.toLowerCase(),
          );
          if (!cat) errs.push(`Unknown category "${cSlug}"`);
          else {
            offerings.push({
              categoryId: cat.id || cat._id || cSlug,
              categorySlug: cat.slug,
              categoryName: cat.name,
              audiences: auds,
            });
          }
        }
        if (hoursOverride) {
          const m = hoursOverride.match(
            /^(MON|TUE|WED|THU|FRI|SAT|SUN)\s+([0-2]\d:[0-5]\d)\s*-\s*([0-2]\d:[0-5]\d)$/i,
          );
          if (!m) errs.push(`Malformed hoursOverride "${hoursOverride}"`);
          else {
            const sch = [{ day: m[1].toUpperCase() as Weekday, intervals: [{ open: m[2], close: m[3] }] }];
            if (validateWeeklySchedule(sch).length > 0) errs.push('Invalid hours schedule');
          }
        }

        const existing = extKey ? shopByExtKey.get(extKey.toLowerCase()) : undefined;
        if (errs.length > 0) {
          errorCount += 1;
          errs.forEach((message) => issues.push({ rowNumber, message }));
          previewRows.push({
            rowNumber,
            externalKey: extKey,
            name,
            shopNumber,
            floorCodes,
            audiences: auds,
            status: 'ERROR',
            errors: errs,
          });
          continue;
        }

        const same =
          existing &&
          existing.name === name &&
          (existing.shopNumber || '') === shopNumber &&
          (existing.floorCodes || [existing.floorNo]).join(',') === floorCodes.join(',') &&
          (existing.contact?.phone || existing.contactNumber || '') === phone &&
          (existing.description || '') === description;

        if (!existing) {
          createCount += 1;
          previewRows.push({
            rowNumber,
            externalKey: extKey,
            name,
            shopNumber,
            floorCodes,
            audiences: auds,
            status: 'CREATE',
            errors: [],
          });
          pending.push({
            status: 'CREATE',
            extKey,
            name,
            shopNumber,
            floorCodes,
            zone,
            offerings,
            phone,
            email,
            shopStatus,
            description,
          });
        } else if (same) {
          unchangedCount += 1;
          previewRows.push({
            rowNumber,
            externalKey: extKey,
            name,
            shopNumber,
            floorCodes,
            audiences: auds,
            status: 'UNCHANGED',
            existingShopId: existing.id,
            errors: [],
          });
        } else {
          updateCount += 1;
          previewRows.push({
            rowNumber,
            externalKey: extKey,
            name,
            shopNumber,
            floorCodes,
            audiences: auds,
            status: 'UPDATE',
            existingShopId: existing.id,
            errors: [],
          });
          pending.push({
            status: 'UPDATE',
            existing,
            extKey,
            name,
            shopNumber,
            floorCodes,
            zone,
            offerings,
            phone,
            email,
            shopStatus,
            description,
          });
        }
      }

      if (action === 'preview') {
        const response: ImportPreviewResponseDTO = {
          mallId: mall.id || mallId,
          mallName: mall.name,
          dryRun: true,
          totalRows: previewRows.length,
          createCount,
          updateCount,
          unchangedCount,
          errorCount,
          rows: previewRows,
          issues,
        };
        return route.fulfill({ json: response });
      }

      let committedCreated = 0;
      let committedUpdated = 0;
      for (const item of pending) {
        if (item.status === 'CREATE') {
          state.shops.push({
            id: `shop-imp-${Date.now()}-${committedCreated + 1}`,
            externalKey: item.extKey,
            name: item.name,
            slug: item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            city: mall.city,
            mallId: mall.id,
            mallName: mall.name,
            shopNumber: item.shopNumber || undefined,
            floorCodes: item.floorCodes,
            floorNo: item.floorCodes[0] || 'G',
            zone: item.zone || undefined,
            offerings: item.offerings,
            shopType: item.offerings[0]?.categoryName || 'General',
            contact: item.phone || item.email ? { phone: item.phone, email: item.email } : undefined,
            contactNumber: item.phone || undefined,
            status: item.shopStatus,
            description: item.description,
            shopImg: 'assets/images/m1.jpg',
          });
          committedCreated += 1;
        } else if (item.existing) {
          item.existing.externalKey = item.extKey;
          item.existing.name = item.name;
          item.existing.shopNumber = item.shopNumber || undefined;
          item.existing.floorCodes = item.floorCodes;
          item.existing.floorNo = item.floorCodes[0] || 'G';
          item.existing.zone = item.zone || undefined;
          item.existing.offerings = item.offerings;
          item.existing.shopType = item.offerings[0]?.categoryName || item.existing.shopType;
          item.existing.contact =
            item.phone || item.email ? { phone: item.phone, email: item.email } : undefined;
          item.existing.contactNumber = item.phone || undefined;
          item.existing.status = item.shopStatus;
          item.existing.description = item.description;
          committedUpdated += 1;
        }
      }

      pushAudit({
        entityType: 'Import',
        entityId: mall.id || mallId,
        entityName: mall.name,
        action: 'IMPORT_COMMIT',
        summary: `Bulk import commit for ${mall.name}: ${committedCreated} created, ${committedUpdated} updated`,
      });

      const commitRes: ImportCommitResponseDTO = {
        mallId: mall.id || mallId,
        mallName: mall.name,
        createdCount: committedCreated,
        updatedCount: committedUpdated,
        unchangedCount,
        skippedCount: errorCount,
      };
      return route.fulfill({ json: commitRes });
    }

    const verifyMatch = pathname.match(/^\/api\/v1\/admin\/verify\/(Mall|Shop)\/([^/]+)$/);
    if (verifyMatch && method === 'POST') {
      const [, entityType, entityId] = verifyMatch as [string, 'Mall' | 'Shop', string];
      const body = route.request().postDataJSON() as { source?: string; verifiedBy?: string };
      const now = new Date();
      const reviewDue = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
      const verification = {
        source: (body.source || 'Field verification').trim(),
        verifiedBy: (body.verifiedBy || 'admin@mallcity.com').trim(),
        lastVerifiedAt: now.toISOString(),
        reviewDueAt: reviewDue.toISOString(),
      };
      if (entityType === 'Mall') {
        const mall = state.malls.find((m) => (m.id || m._id) === entityId);
        if (!mall) return route.fulfill({ status: 404, json: { message: 'Mall not found' } });
        mall.verification = verification;
        mall.coverage = 'verified';
        pushAudit({
          entityType: 'Mall',
          entityId: mall.id || entityId,
          entityName: mall.name,
          action: 'UPDATE',
          summary: `Verified mall ${mall.name} via ${verification.source}`,
        });
        return route.fulfill({ json: { msg: 'Mall Verified', data: { entityType, id: entityId, name: mall.name, verification } } });
      }
      const shop = state.shops.find((s) => (s.id || s._id) === entityId);
      if (!shop) return route.fulfill({ status: 404, json: { message: 'Shop not found' } });
      shop.verification = verification;
      pushAudit({
        entityType: 'Shop',
        entityId: shop.id || entityId,
        entityName: shop.name,
        action: 'UPDATE',
        summary: `Verified outlet ${shop.name} via ${verification.source}`,
      });
      return route.fulfill({ json: { msg: 'Shop Verified', data: { entityType, id: entityId, name: shop.name, verification } } });
    }

    if (pathname === '/api/v1/admin/dashboard-summary' && method === 'GET') {
      const now = Date.now();
      const summary: DashboardSummaryDTO = {
        cities: {
          total: state.cities.length,
          active: state.cities.filter((c) => c.isActive !== false).length,
          inactive: state.cities.filter((c) => c.isActive === false).length,
        },
        malls: {
          total: state.malls.length,
          active: state.malls.filter((m) => (m.status || 'ACTIVE') === 'ACTIVE').length,
          draft: state.malls.filter((m) => m.status === 'DRAFT').length,
          temporarilyClosed: state.malls.filter((m) => m.status === 'TEMPORARILY_CLOSED').length,
          archived: state.malls.filter((m) => m.status === 'ARCHIVED').length,
        },
        shops: {
          total: state.shops.length,
          active: state.shops.filter((s) => (s.status || 'ACTIVE') === 'ACTIVE').length,
          draft: state.shops.filter((s) => s.status === 'DRAFT').length,
          temporarilyClosed: state.shops.filter((s) => s.status === 'TEMPORARILY_CLOSED').length,
          archived: state.shops.filter((s) => s.status === 'ARCHIVED').length,
        },
        categories: {
          total: state.categories.length,
          active: state.categories.filter((c) => c.isActive !== false).length,
        },
        brands: {
          total: state.brands.length,
          active: state.brands.filter((b) => b.isActive !== false).length,
        },
        staleVerifications: {
          malls: state.malls.filter(
            (m) =>
              m.status !== 'ARCHIVED' &&
              (!m.verification?.lastVerifiedAt ||
                (m.verification?.reviewDueAt && new Date(m.verification.reviewDueAt).getTime() <= now)),
          ).length,
          shops: state.shops.filter(
            (s) =>
              s.status !== 'ARCHIVED' &&
              (!s.verification?.lastVerifiedAt ||
                (s.verification?.reviewDueAt && new Date(s.verification.reviewDueAt).getTime() <= now)),
          ).length,
        },
      };
      return route.fulfill({ json: summary });
    }

    if ((pathname === '/api/v1/audit-logs' || pathname === '/api/v1/audit-log') && method === 'GET') {
      const entityType = reqUrl.searchParams.get('entityType') || '';
      const action = reqUrl.searchParams.get('action') || '';
      const q = (reqUrl.searchParams.get('q') || '').trim().toLowerCase();
      const filtered = state.auditLogs.filter((entry) => {
        if (entityType && entry.entityType !== entityType) return false;
        if (action && entry.action !== action) return false;
        if (q) {
          const hay = `${entry.entityName || ''} ${entry.summary} ${entry.actorEmail || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      return route.fulfill({ json: { items: filtered, total: filtered.length } });
    }

    if (pathname === '/api/v1/admin/metrics' && method === 'GET') {
      return route.fulfill({
        json: {
          uptimeSeconds: 120,
          readiness: 'ready',
          database: 'connected',
          requests: {
            total: 24,
            status2xx: 22,
            status4xx: 2,
            status5xx: 0,
            avgLatencyMs: 6.4,
            p95LatencyMs: 14.2,
          },
          analytics: {
            totalEvents: state.auditLogs.length + 3,
            byEvent: {
              page_view: 1,
              city_select: 1,
              mall_view: 1,
              shop_view: 0,
              directions_click: 0,
              intent_search: 0,
            },
            topCities: [{ citySlug: 'gurugram', count: 2 }],
          },
          generatedAt: new Date().toISOString(),
        },
      });
    }

    if (pathname === '/api/v1/logs/events' && method === 'POST') {
      return route.fulfill({ status: 202, json: { accepted: true } });
    }

    if (pathname === '/api/v1/logs' && method === 'POST') {
      return route.fulfill({ json: { message: 'Log ingested successfully' } });
    }

    return route.fulfill({ status: 404, json: { message: `Unhandled mock endpoint: ${pathname}` } });
  });
}
