import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// Load .env from the project root so the app also works when the process
// is started from another directory (Passenger / cPanel, cron jobs, ...).
// Note: variables already present in the environment (e.g. the cPanel
// "Environment variables" panel) win over the file and are not overwritten.
dotenv.config({ path: path.join(rootDir, '.env'), quiet: true });

const num = (value, fallback) => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const bool = (value, fallback = false) => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};
const resolve = (value, fallback) => path.resolve(rootDir, value || fallback);
// Normalizes "/sub", "sub", "sub/" -> "/sub"; "" or "/" -> "" (mounted at root).
const normalizeBasePath = (value) => {
  const trimmed = (value || '').trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === '/') return '';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
};

// Default to production so the app fails safe (secure cookies, no debug
// leakage) if a host like Passenger/cPanel doesn't propagate NODE_ENV.
const nodeEnv = process.env.NODE_ENV || 'production';
const isProduction = nodeEnv === 'production';

// Passenger (cPanel "Setup Node.js App") exports the mount point and always
// sits behind a proxy, so a sub-folder deployment needs no manual settings.
const isPassenger = Boolean(process.env.IN_PASSENGER || process.env.PASSENGER_BASE_URI || process.env.PASSENGER_APP_ENV);

const appUrl = (process.env.APP_URL || '').replace(/\/+$/, '');
const basePath = normalizeBasePath(process.env.BASE_PATH || process.env.PASSENGER_BASE_URI);
// APP_URL is often written with the sub-path already included, so appending
// basePath blindly would produce https://host/exchange/exchange.
const publicUrl = !appUrl || appUrl.toLowerCase().endsWith(basePath.toLowerCase()) ? appUrl : appUrl + basePath;

export const config = {
  rootDir,
  nodeEnv,
  isProduction,
  isTest: nodeEnv === 'test',
  port: num(process.env.PORT, 3000),
  // 0.0.0.0 so the app is reachable on shared hosts/containers that proxy
  // from outside localhost; set HOST=127.0.0.1 explicitly for local-only use.
  host: process.env.HOST || '0.0.0.0',
  // Public base URL (e.g. https://exchange.example.com) used to print
  // absolute links (admin login) instead of assuming localhost.
  appUrl,
  // Set when the app is deployed under a sub-path (e.g. https://host/Exchange)
  // instead of the domain/subdomain root. Auto-detected under Passenger.
  basePath,
  // appUrl + basePath, deduplicated; empty when APP_URL is not configured.
  publicUrl,
  trustProxy: bool(process.env.TRUST_PROXY, isPassenger),
  databaseFile: resolve(process.env.DATABASE_FILE, './data/mirdamad.sqlite'),
  uploadDir: resolve(process.env.UPLOAD_DIR, './public/uploads'),
  uploadMaxBytes: num(process.env.UPLOAD_MAX_BYTES, 1024 * 1024),
  session: {
    secret: process.env.SESSION_SECRET || 'insecure-development-secret',
    name: process.env.SESSION_NAME || 'mirdamad.sid',
    ttlMinutes: num(process.env.SESSION_TTL_MINUTES, 120),
    secure: bool(process.env.COOKIE_SECURE, isProduction),
  },
  login: {
    windowMinutes: num(process.env.LOGIN_RATE_WINDOW_MINUTES, 15),
    maxAttempts: num(process.env.LOGIN_RATE_MAX_ATTEMPTS, 8),
    lockThreshold: num(process.env.ACCOUNT_LOCK_THRESHOLD, 10),
    lockMinutes: num(process.env.ACCOUNT_LOCK_MINUTES, 15),
  },
  bootstrapAdmin: {
    username: process.env.ADMIN_USERNAME || 'ExchangeAdmin',
    password: process.env.ADMIN_PASSWORD || '',
    name: process.env.ADMIN_NAME || 'مدیر سامانه',
  },
};

if (config.isProduction && config.session.secret === 'insecure-development-secret') {
  throw new Error('SESSION_SECRET must be configured with a strong random value in production.');
}

export default config;
