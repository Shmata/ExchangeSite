import { Router } from 'express';
import {
  SETTING_DEFINITIONS,
  createAnnouncement,
  createFaq,
  deleteAnnouncement,
  deleteFaq,
  getAnnouncement,
  getFaq,
  listAnnouncements,
  listFaqs,
  saveSettings,
  updateAnnouncement,
  updateFaq,
} from '../../models/content.js';
import { announcementSchema, faqSchema, validate } from '../../validation/schemas.js';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../../utils/format.js';

const router = Router();

router.get('/', (req, res) => {
  res.render('admin/content/settings', {
    title: 'محتوای سایت',
    definitions: SETTING_DEFINITIONS,
    errors: {},
  });
});

router.post('/', (req, res) => {
  saveSettings(req.body, req.currentUser.id);
  req.flash('success', 'اطلاعات سایت ذخیره شد.');
  res.redirect('/admin/content');
});

// --- FAQs -----------------------------------------------------------------

router.get('/faqs', (req, res) => {
  res.render('admin/content/faqs', {
    title: 'پرسش‌های متداول',
    faqs: listFaqs(),
    values: { question: '', answer: '', display_order: 0, is_active: true },
    editing: null,
    errors: {},
  });
});

router.get('/faqs/:id/edit', (req, res, next) => {
  const faq = getFaq(req.params.id);
  if (!faq) return next();
  return res.render('admin/content/faqs', {
    title: 'ویرایش پرسش',
    faqs: listFaqs(),
    values: faq,
    editing: faq,
    errors: {},
  });
});

router.post('/faqs', (req, res) => {
  const { data, errors } = validate(faqSchema, req.body);
  if (errors) {
    return res.status(422).render('admin/content/faqs', {
      title: 'پرسش‌های متداول',
      faqs: listFaqs(),
      values: req.body,
      editing: null,
      errors,
    });
  }
  createFaq(data, req.currentUser.id);
  req.flash('success', 'پرسش جدید ثبت شد.');
  return res.redirect('/admin/content/faqs');
});

router.post('/faqs/:id', (req, res, next) => {
  const faq = getFaq(req.params.id);
  if (!faq) return next();
  const { data, errors } = validate(faqSchema, req.body);
  if (errors) {
    return res.status(422).render('admin/content/faqs', {
      title: 'ویرایش پرسش',
      faqs: listFaqs(),
      values: { ...faq, ...req.body },
      editing: faq,
      errors,
    });
  }
  updateFaq(faq.id, data, req.currentUser.id);
  req.flash('success', 'پرسش بروزرسانی شد.');
  return res.redirect('/admin/content/faqs');
});

router.post('/faqs/:id/delete', (req, res, next) => {
  const faq = getFaq(req.params.id);
  if (!faq) return next();
  deleteFaq(faq.id);
  req.flash('success', 'پرسش حذف شد.');
  return res.redirect('/admin/content/faqs');
});

// --- Announcements --------------------------------------------------------

const announcementValues = (source = {}) => ({
  title: source.title ?? '',
  body: source.body ?? '',
  level: source.level ?? 'info',
  starts_at: source.starts_at ? toDateTimeLocalValue(source.starts_at) : '',
  ends_at: source.ends_at ? toDateTimeLocalValue(source.ends_at) : '',
  display_order: source.display_order ?? 0,
  is_active: source.is_active ?? true,
});

router.get('/announcements', (req, res) => {
  res.render('admin/content/announcements', {
    title: 'اطلاعیه‌ها',
    announcements: listAnnouncements(),
    values: announcementValues(),
    editing: null,
    errors: {},
  });
});

router.get('/announcements/:id/edit', (req, res, next) => {
  const announcement = getAnnouncement(req.params.id);
  if (!announcement) return next();
  return res.render('admin/content/announcements', {
    title: 'ویرایش اطلاعیه',
    announcements: listAnnouncements(),
    values: announcementValues(announcement),
    editing: announcement,
    errors: {},
  });
});

const normaliseWindow = (data) => ({
  ...data,
  starts_at: data.starts_at ? fromDateTimeLocalValue(data.starts_at) : null,
  ends_at: data.ends_at ? fromDateTimeLocalValue(data.ends_at) : null,
});

router.post('/announcements', (req, res) => {
  const { data, errors } = validate(announcementSchema, req.body);
  if (errors) {
    return res.status(422).render('admin/content/announcements', {
      title: 'اطلاعیه‌ها',
      announcements: listAnnouncements(),
      values: announcementValues(req.body),
      editing: null,
      errors,
    });
  }
  createAnnouncement(normaliseWindow(data), req.currentUser.id);
  req.flash('success', 'اطلاعیه ثبت شد.');
  return res.redirect('/admin/content/announcements');
});

router.post('/announcements/:id', (req, res, next) => {
  const announcement = getAnnouncement(req.params.id);
  if (!announcement) return next();
  const { data, errors } = validate(announcementSchema, req.body);
  if (errors) {
    return res.status(422).render('admin/content/announcements', {
      title: 'ویرایش اطلاعیه',
      announcements: listAnnouncements(),
      values: announcementValues(req.body),
      editing: announcement,
      errors,
    });
  }
  updateAnnouncement(announcement.id, normaliseWindow(data), req.currentUser.id);
  req.flash('success', 'اطلاعیه بروزرسانی شد.');
  return res.redirect('/admin/content/announcements');
});

router.post('/announcements/:id/delete', (req, res, next) => {
  const announcement = getAnnouncement(req.params.id);
  if (!announcement) return next();
  deleteAnnouncement(announcement.id);
  req.flash('success', 'اطلاعیه حذف شد.');
  return res.redirect('/admin/content/announcements');
});

export default router;
