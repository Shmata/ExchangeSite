import rateLimit from 'express-rate-limit';
import config from '../config/env.js';

export const loginLimiter = rateLimit({
  windowMs: config.login.windowMinutes * 60 * 1000,
  limit: config.login.maxAttempts,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: 'تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً چند دقیقه بعد دوباره تلاش کنید.',
  handler: (req, res) => {
    res.status(429).render('admin/login', {
      layout: false,
      title: 'ورود مدیریت',
      error: 'تعداد تلاش‌های ورود بیش از حد مجاز است. لطفاً بعداً دوباره تلاش کنید.',
      username: '',
      next: '',
    });
  },
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'too_many_requests' },
});

export const adminWriteLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 90,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});
