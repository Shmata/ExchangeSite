import crypto from 'node:crypto';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const isMultipart = (req) => (req.get('content-type') || '').startsWith('multipart/form-data');

function checkToken(req) {
  const provided = Buffer.from(String(req.body?._csrf || req.get('x-csrf-token') || ''));
  const expected = Buffer.from(String(req.session?.csrfToken || ''));
  return expected.length > 0 && provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
}

function invalidTokenError() {
  const error = new Error('توکن امنیتی نامعتبر است. صفحه را تازه‌سازی کرده و دوباره تلاش کنید.');
  error.status = 403;
  return error;
}

/**
 * Synchroniser-token CSRF protection: a random token is bound to the session
 * and must be echoed back in the `_csrf` field or `x-csrf-token` header for
 * every state-changing request.
 *
 * Multipart requests are skipped here because their body is parsed later by
 * multer; those routes run `verifyCsrf` right after the upload middleware.
 */
export function csrfProtection(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('base64url');
  }
  res.locals.csrfToken = req.session.csrfToken;

  if (SAFE_METHODS.has(req.method) || isMultipart(req)) return next();
  return checkToken(req) ? next() : next(invalidTokenError());
}

/** CSRF check for multipart routes, mounted after the upload middleware. */
export function verifyCsrf(req, res, next) {
  return checkToken(req) ? next() : next(invalidTokenError());
}
