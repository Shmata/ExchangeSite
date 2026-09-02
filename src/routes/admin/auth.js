import { Router } from 'express';
import config from '../../config/env.js';
import { loginLimiter } from '../../middleware/rateLimit.js';
import { redirectIfAuthenticated, requireAuth } from '../../middleware/auth.js';
import {
  getUserByUsername,
  isLocked,
  registerFailedLogin,
  registerSuccessfulLogin,
  verifyPassword,
  updateUser,
} from '../../models/users.js';
import { loginSchema, passwordChangeSchema, validate } from '../../validation/schemas.js';

const router = Router();

const safeNext = (value) => {
  let target = String(value || '');
  // `next` may come from req.originalUrl (includes BASE_PATH); strip it so the
  // value stays mount-relative, matching every other res.redirect() call here.
  if (config.basePath && target.startsWith(config.basePath)) {
    target = target.slice(config.basePath.length) || '/admin';
  }
  return target.startsWith('/admin') && !target.startsWith('//') ? target : '/admin';
};

router.get('/login', redirectIfAuthenticated, (req, res) => {
  res.render('admin/login', {
    title: 'ورود مدیریت',
    error: null,
    username: '',
    next: safeNext(req.query.next),
  });
});

router.post('/login', loginLimiter, redirectIfAuthenticated, async (req, res, next) => {
  const target = safeNext(req.body.next);
  const { data, errors } = validate(loginSchema, req.body);

  const fail = (message, username = '') =>
    res.status(401).render('admin/login', { title: 'ورود مدیریت', error: message, username, next: target });

  if (errors) return fail('نام کاربری و رمز عبور را وارد کنید.');

  try {
    const user = getUserByUsername(data.username);
    // Always run a comparison to keep the response time roughly constant.
    const hash = user?.password_hash ?? '$2b$12$0000000000000000000000000000000000000000000000000000';
    const passwordOk = await verifyPassword(data.password, hash);

    if (!user || !passwordOk || !user.is_active) {
      if (user && !passwordOk) registerFailedLogin(user);
      return fail('نام کاربری یا رمز عبور نادرست است.', data.username);
    }
    if (isLocked(user)) {
      return fail('این حساب موقتاً به دلیل تلاش‌های ناموفق قفل شده است. چند دقیقه بعد تلاش کنید.', data.username);
    }

    registerSuccessfulLogin(user);
    return req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      req.session.flash = [{ type: 'success', message: `خوش آمدید، ${user.display_name}` }];
      return req.session.save((saveErr) => (saveErr ? next(saveErr) : res.redirect(target)));
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/logout', requireAuth, (req, res) => {
  req.session.destroy(() => {
    res.clearCookie(config.session.name, { path: config.basePath || '/' });
    res.redirect('/admin/login');
  });
});

router.get('/profile', requireAuth, (req, res) => {
  res.render('admin/profile', { title: 'حساب کاربری', errors: {} });
});

router.post('/profile/password', requireAuth, async (req, res, next) => {
  const { data, errors } = validate(passwordChangeSchema, req.body);
  if (errors) return res.status(422).render('admin/profile', { title: 'حساب کاربری', errors });

  try {
    const user = getUserByUsername(req.currentUser.username);
    const ok = await verifyPassword(data.current_password, user.password_hash);
    if (!ok) {
      return res
        .status(422)
        .render('admin/profile', { title: 'حساب کاربری', errors: { current_password: 'رمز فعلی نادرست است.' } });
    }
    await updateUser(
      user.id,
      {
        displayName: user.display_name,
        role: user.role,
        isActive: Boolean(user.is_active),
        password: data.new_password,
      },
      user.id,
    );
    req.flash('success', 'رمز عبور با موفقیت تغییر کرد.');
    return res.redirect('/admin/profile');
  } catch (error) {
    return next(error);
  }
});

export default router;
