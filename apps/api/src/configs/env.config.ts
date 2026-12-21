import path from 'path';
import dotenv from 'dotenv';

dotenv.config({
  path: path.resolve(process.cwd(), '.env'),
});

const env = process.env.NODE_ENV || 'development';
const rawClientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:4200';
const clientOrigins = rawClientOrigin
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowedOrigins = Array.from(
  new Set([
    ...clientOrigins,
    'http://localhost:4200',
    'http://127.0.0.1:4200',
    'http://localhost:3000',
  ]),
);

export const config = {
  env,
  isDev: env === 'development',
  isProd: env === 'production',
  port: Number(process.env.PORT) || 5000,
  clientOrigin: rawClientOrigin,
  clientOrigins,
  allowedOrigins,
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/mallcity',
  jwt: {
    secret: process.env.JWT_SECRET || 'supersecret_jwt_key_mallcity_2026',
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    refreshCookieName: process.env.JWT_REFRESH_COOKIE_NAME || 'mc_refresh',
  },
  adminSeed: {
    name: process.env.ADMIN_NAME || 'Super Admin',
    username: process.env.ADMIN_USERNAME || 'admin',
    email: process.env.ADMIN_EMAIL || 'admin@mallcity.com',
    password: process.env.ADMIN_PASSWORD || 'Admin@123456',
  },
  storage: {
    provider: (process.env.STORAGE_PROVIDER || 'local').toLowerCase(),
    localDir: process.env.STORAGE_LOCAL_DIR || path.resolve(process.cwd(), 'uploads'),
    publicBaseUrl: process.env.STORAGE_PUBLIC_BASE_URL || '',
    cloudEndpoint: process.env.STORAGE_CLOUD_ENDPOINT || '',
    cloudBucket: process.env.STORAGE_BUCKET || '',
    cloudRegion: process.env.STORAGE_REGION || 'auto',
    cloudAccessKey: process.env.STORAGE_ACCESS_KEY || '',
    cloudSecretKey: process.env.STORAGE_SECRET_KEY || '',
  },
};
