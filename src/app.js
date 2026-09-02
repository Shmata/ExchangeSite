import path from 'node:path';
import express from 'express';
import session from 'express-session';
import connectSqlite3 from 'connect-sqlite3';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';

import config from './config/env.js';
import { runMigrations } from './db/migrate.js';
import { csrfProtection } from './middleware/csrf.js';
import { loadCurrentUser } from './middleware/auth.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { getSettings } from './models/content.js';
import * as fmt from './utils/format.js';
import publicRoutes from './routes/public.js';
import apiRoutes from './routes/api.js';
import adminRoutes from './routes/admin/index.js';

const SQLiteStore = connectSqlite3(session);

export function createApp({ migrate = true } = {}) {
  if (migrate) runMigrations({ silent: true });

  const app = express();
  const viewsDir = path.join(config.rootDir, 'src', 'views');

  app.set('view engine', 'ejs');
  app.set('views', viewsDir);
  app.set('x-powered-by', false);
  if (config.trustProxy) app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'"],
          connectSrc: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          upgradeInsecureRequests: config.isProduction ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'same-origin' },
    }),
  );
  app.use(compression());
  if (!config.isTest) app.use(morgan(config.isProduction ? 'combined' : 'dev'));

  app.use(express.urlencoded({ extended: false, limit: '256kb' }));
  app.use(express.json({ limit: '256kb' }));

  app.use('/static', express.static(path.join(config.rootDir, 'public'), { maxAge: config.isProduction ? '7d' : 0 }));
  app.use('/uploads', express.static(config.uploadDir, { maxAge: config.isProduction ? '7d' : 0, index: false }));
  app.use(
    '/vendor/chart.js',
    express.static(path.join(config.rootDir, 'node_modules', 'chart.js', 'dist'), { maxAge: '30d', index: false }),
  );
  app.use(
    '/vendor/fonts',
    express.static(path.join(config.rootDir, 'node_modules', 'vazirmatn', 'fonts', 'webfonts'), {
      maxAge: '30d',
      index: false,
    }),
  );

  app.use(
    session({
      store: new SQLiteStore({
        db: 'sessions.sqlite',
        dir: path.dirname(config.databaseFile),
        concurrentDB: true,
      }),
      name: config.session.name,
      secret: config.session.secret,
      resave: false,
      saveUninitialized: false,
      rolling: true,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.session.secure,
        maxAge: config.session.ttlMinutes * 60 * 1000,
      },
    }),
  );

  app.use(csrfProtection);
  app.use(loadCurrentUser);

  // Simple session-backed flash messages.
  app.use((req, res, next) => {
    req.flash = (type, message) => {
      req.session.flash = req.session.flash || [];
      req.session.flash.push({ type, message });
    };
    res.locals.flashes = req.session.flash || [];
    req.session.flash = [];
    next();
  });

  app.use((req, res, next) => {
    res.locals.settings = getSettings();
    res.locals.fmt = fmt;
    res.locals.currentPath = req.path;
    res.locals.query = req.query;
    res.locals.title = '';
    res.locals.metaDescription = '';
    // Safe payload for <script type="application/json"> data islands.
    res.locals.jsonScript = (value) => JSON.stringify(value ?? null).replace(/</g, '\\u003c');
    next();
  });

  app.use('/api', apiLimiter, apiRoutes);
  app.use('/admin', adminRoutes);
  app.use('/', publicRoutes);

  app.use((req, res) => {
    res.status(404);
    if (req.path.startsWith('/api/')) return res.json({ error: 'not_found' });
    return res.render('public/error', {
      title: 'صفحه یافت نشد',
      status: 404,
      message: 'صفحه‌ای که به دنبال آن بودید پیدا نشد.',
    });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error(err);
    const message = status < 500 ? err.message : 'خطای غیرمنتظره‌ای رخ داد. لطفاً دوباره تلاش کنید.';

    if (req.path.startsWith('/api/')) {
      return res.status(status).json({ error: message });
    }
    if (req.path.startsWith('/admin')) {
      return res.status(status).render('admin/error', { title: 'خطا', status, message });
    }
    return res.status(status).render('public/error', { title: 'خطا', status, message });
  });

  return app;
}

export default createApp;
