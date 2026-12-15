import { environment } from '../../environments/environment';

export const API_BASEURL = environment.apiBaseUrl;

export const APIS = {
  CITY: '/v1/city',
  MALL: '/v1/mall',
  SHOP: '/v1/shop',
  CATEGORY: '/v1/categories',
  BRAND: '/v1/brands',
  AUTH: '/v1/auth',
  ADMIN: '/v1/auth',
  ADMIN_OPS: '/v1/admin',
  ADMIN_DASHBOARD: '/v1/admin/dashboard-summary',
  LOGIN: '/login',
  LOGS: '/v1/logs',
  AUDIT_LOGS: '/v1/audit-logs',
  IMPORTS: '/v1/imports',
  SEARCH: '/v1/search',
  HEALTH: '/v1/health',
};
