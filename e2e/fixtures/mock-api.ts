import { Page, Request as PwRequest } from '@playwright/test';
import {
  AuditAction,
  AuditEntityType,
  AuditLogDTO,
  AuthResponseDTO,
  BrandDTO,
  buildDefaultFloors,
  CategoryDTO,
  CityDTO,
  MallDTO,
  normalizeFloorCode,
  ShopDTO,
  ShopOfferingDTO,
  USER_ROLES,
  wouldCreateCategoryCycle,
} from '@mallcity/shared';
import { FIXTURE_CITIES, FIXTURE_MALLS, FIXTURE_SHOPS } from './catalog-fixtures';

export const IS_LIVE_E2E = process.env.E2E_MODE === 'live';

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
    categories: [
      { id: 'cat-fashion', name: 'Fashion', slug: 'fashion', aliases: ['Apparel'], parentId: null, isActive: true },
      { id: 'cat-footwear', name: 'Footwear', slug: 'footwear', aliases: ['Shoes'], parentId: 'cat-fashion', isActive: true },
      { id: 'cat-sports-shoes', name: 'Sports shoes', slug: 'sports-shoes', aliases: ['Sneakers'], parentId: 'cat-footwear', isActive: true },
      { id: 'cat-clothing', name: 'Clothing', slug: 'clothing', aliases: ['Clothes'], parentId: 'cat-fashion', isActive: true },
    ] as CategoryDTO[],
    brands: [
      { id: 'brand-zara', name: 'Zara', slug: 'zara', aliases: ['ZARA'], defaultCategoryIds: ['cat-clothing'], logo: 'assets/images/b2.jpg', isActive: true },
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
        const includeUnpublished = reqUrl.searchParams.get('includeUnpublished') === 'true';
        const activeCities = new Set(
          state.cities.filter((c) => c.isActive !== false).map((c) => c.name.toLowerCase()),
        );
        const filtered = state.malls.filter((m) => {
          const status = m.status || 'ACTIVE';
          if (!includeUnpublished) {
            if (!activeCities.has(m.city.toLowerCase())) return false;
            if (status !== 'ACTIVE' && status !== 'TEMPORARILY_CLOSED') return false;
          }
          if (cityParam && m.city.toLowerCase() !== cityParam) return false;
          return true;
        });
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
      const shopId = shopItemMatch[1];
      const existing = state.shops.find(
        (s) => s.id === shopId || s._id === shopId || s.slug === shopId,
      );
      if (!existing) {
        return route.fulfill({ status: 404, json: { message: 'Shop not found' } });
      }
      const mall = state.malls.find(
        (m) => (m.id || m._id) === existing.mallId || m.name === existing.mallName,
      );
      return route.fulfill({ json: { shop: existing, mall } });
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
      const cityParam = (reqUrl.searchParams.get('city') || '').toLowerCase();
      const mallName = (reqUrl.searchParams.get('mallName') || '').toLowerCase();
      const floorParam = reqUrl.searchParams.get('floor') || reqUrl.searchParams.get('floorNo');
      const includeUnpublished = reqUrl.searchParams.get('includeUnpublished') === 'true';

      const activeCities = new Set(
        state.cities.filter((c) => c.isActive !== false).map((c) => c.name.toLowerCase()),
      );
      const activeMallIds = new Set(
        state.malls
          .filter((m) => (m.status || 'ACTIVE') === 'ACTIVE' || m.status === 'TEMPORARILY_CLOSED')
          .map((m) => m.id || m._id),
      );

      const filtered = state.shops.filter((shop) => {
        if (!includeUnpublished) {
          if (!activeCities.has(shop.city.toLowerCase())) return false;
          if (shop.mallId && !activeMallIds.has(shop.mallId)) return false;
          const st = shop.status || 'ACTIVE';
          if (st !== 'ACTIVE' && st !== 'TEMPORARILY_CLOSED') return false;
        }
        if (mallId && shop.mallId !== mallId) return false;
        if (cityParam && shop.city.toLowerCase() !== cityParam) return false;
        if (mallName && shop.mallName.toLowerCase() !== mallName) return false;
        if (floorParam) {
          const code = normalizeFloorCode(floorParam);
          const floors = (shop.floorCodes || [shop.floorNo]).filter(Boolean).map(normalizeFloorCode);
          if (!floors.includes(code)) return false;
        }
        return true;
      });
      return route.fulfill({ json: filtered });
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

    if (pathname === '/api/v1/logs' && method === 'POST') {
      return route.fulfill({ json: { message: 'Log ingested successfully' } });
    }

    return route.fulfill({ status: 404, json: { message: `Unhandled mock endpoint: ${pathname}` } });
  });
}
