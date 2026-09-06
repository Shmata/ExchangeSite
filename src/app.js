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

  // Everything is mounted on this router so the app also works when deployed
  // under a sub-path (config.basePath, e.g. cPanel "Application URL" = a
  // folder). Express strips the mount prefix from req.path for every layer
  // below, so all routes/redirects/404 checks stay unaware of the prefix.
  const router = express.Router();

  router.use(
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
  router.use(compression());
  if (!config.isTest) router.use(morgan(config.isProduction ? 'combined' : 'dev'));

  router.use(express.urlencoded({ extended: false, limit: '256kb' }));
  router.use(express.json({ limit: '256kb' }));

  // res.redirect('/x') always produces an origin-absolute Location header, so
  // it must be prefixed by hand here rather than relying on router mounting.
  router.use((req, res, next) => {
    if (config.basePath) {
      const originalRedirect = res.redirect.bind(res);
      res.redirect = (a, b) => {
        const hasStatus = typeof a === 'number';
        const url = hasStatus ? b : a;
        const prefixed = typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? config.basePath + url : url;
        return hasStatus ? originalRedirect(a, prefixed) : originalRedirect(prefixed);
      };
    }
    next();
  });

  // Assets keep the exact paths they have on disk inside `public/`
  // (/css, /js, /img, /fonts, /vendor, /uploads). A Passenger/cPanel host that
  // serves `<app root>/public` itself then resolves the same URLs as Express,
  // instead of 404ing on a prefix that exists only inside the Node app.
  const staticOptions = { maxAge: config.isProduction ? '7d' : 0, index: false, redirect: false };
  router.use(express.static(path.join(config.rootDir, 'public'), staticOptions));
  // Legacy prefix, kept so pages cached from an earlier deploy still resolve.
  router.use('/static', express.static(path.join(config.rootDir, 'public'), staticOptions));
  router.use('/uploads', express.static(config.uploadDir, staticOptions));

  router.use(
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
        path: config.basePath || '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: config.session.secure,
        maxAge: config.session.ttlMinutes * 60 * 1000,
      },
    }),
  );

  router.use(csrfProtection);
  router.use(loadCurrentUser);

  // Simple session-backed flash messages.
  router.use((req, res, next) => {
    req.flash = (type, message) => {
      req.session.flash = req.session.flash || [];
      req.session.flash.push({ type, message });
    };
    res.locals.flashes = req.session.flash || [];
    req.session.flash = [];
    next();
  });

  router.use((req, res, next) => {
    res.locals.settings = getSettings();
    res.locals.fmt = fmt;
    res.locals.currentPath = req.path;
    res.locals.query = req.query;
    res.locals.title = '';
    res.locals.metaDescription = '';
    // Prefix for hrefs/asset URLs in templates so links work under a sub-path deployment.
    res.locals.mountPath = config.basePath;
    // Safe payload for <script type="application/json"> data islands.
    res.locals.jsonScript = (value) => JSON.stringify(value ?? null).replace(/</g, '\\u003c');
    next();
  });

  router.use('/api', apiLimiter, apiRoutes);
  router.use('/admin', adminRoutes);
  router.use('/', publicRoutes);

  router.use((req, res) => {
    res.status(404);
    if (req.path.startsWith('/api/')) return res.json({ error: 'not_found' });
    return res.render('public/error', {
      title: 'صفحه یافت نشد',
      status: 404,
      message: 'صفحه‌ای که به دنبال آن بودید پیدا نشد.',
    });
  });

  // eslint-disable-next-line no-unused-vars
  router.use((err, req, res, next) => {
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

  app.use(config.basePath || '/', router);

  return app;
}

export default createApp;
