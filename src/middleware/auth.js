import { getUserById } from '../models/users.js';

/** Loads the signed-in administrator into `req.currentUser` / `res.locals.currentUser`. */
export function loadCurrentUser(req, res, next) {
  const userId = req.session?.userId;
  req.currentUser = userId ? getUserById(userId) : null;
  if (req.currentUser && !req.currentUser.is_active) {
    req.session.destroy(() => {});
    req.currentUser = null;
  }
  res.locals.currentUser = req.currentUser;
  next();
}

export function requireAuth(req, res, next) {
  if (req.currentUser) return next();
  if (req.accepts(['html', 'json']) === 'json') return res.status(401).json({ error: 'unauthenticated' });
  const returnTo = encodeURIComponent(req.originalUrl);
  return res.redirect(`/admin/login?next=${returnTo}`);
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (req.currentUser && roles.includes(req.currentUser.role)) return next();
    const error = new Error('شما به این بخش دسترسی ندارید.');
    error.status = 403;
    return next(error);
  };
}

export function redirectIfAuthenticated(req, res, next) {
  if (req.currentUser) return res.redirect('/admin');
  return next();
}
