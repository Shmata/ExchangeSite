import { Router } from 'express';
import { verifyCsrf } from '../../middleware/csrf.js';
import { imageUpload, removeUploadedFile, uploadedFileUrl } from '../../middleware/upload.js';
import {
  createCurrency,
  currencyCodeExists,
  deleteCurrency,
  getCurrencyById,
  listCurrencies,
  setCurrencyActive,
  updateCurrency,
} from '../../models/currencies.js';
import { getPriceSeries, listPriceRecords, snapshotPrices } from '../../models/priceHistory.js';
import { currencySchema, validate } from '../../validation/schemas.js';
import { resolveRange, RANGES } from '../../utils/range.js';

const router = Router();

const formDefaults = {
  code: '',
  slug: '',
  name_fa: '',
  name_en: '',
  symbol: '',
  country_fa: '',
  flag_emoji: '',
  unit_label: 'تومان',
  base_amount: 1,
  buy_price: '',
  sell_price: '',
  transfer_price: '',
  description: '',
  display_order: 0,
  is_active: true,
  record_history: true,
};

router.get('/', (req, res) => {
  res.render('admin/currencies/list', {
    title: 'مدیریت ارزها',
    currencies: listCurrencies({
      search: String(req.query.q || ''),
      sort: String(req.query.sort || 'order'),
      dir: String(req.query.dir || 'asc'),
    }),
    q: req.query.q || '',
  });
});

router.get('/new', (req, res) => {
  res.render('admin/currencies/form', {
    title: 'افزودن ارز',
    currency: null,
    values: formDefaults,
    errors: {},
  });
});

router.post('/', imageUpload.single('flag_image_file'), verifyCsrf, (req, res) => {
  const { data, errors } = validate(currencySchema, req.body);
  const values = { ...formDefaults, ...req.body };

  if (errors) {
    if (req.file) removeUploadedFile(uploadedFileUrl(req.file.filename));
    return res.status(422).render('admin/currencies/form', { title: 'افزودن ارز', currency: null, values, errors });
  }
  if (currencyCodeExists(data.code)) {
    if (req.file) removeUploadedFile(uploadedFileUrl(req.file.filename));
    return res.status(422).render('admin/currencies/form', {
      title: 'افزودن ارز',
      currency: null,
      values,
      errors: { code: 'این کد ارز قبلاً ثبت شده است.' },
    });
  }

  const created = createCurrency(
    { ...data, flag_image: req.file ? uploadedFileUrl(req.file.filename) : null },
    req.currentUser.id,
  );
  if (data.record_history) snapshotPrices('currency', created, req.currentUser.id);

  req.flash('success', `ارز «${created.name_fa}» ثبت شد.`);
  return res.redirect('/admin/currencies');
});

router.get('/:id/edit', (req, res, next) => {
  const currency = getCurrencyById(req.params.id);
  if (!currency) return next();
  return res.render('admin/currencies/form', {
    title: `ویرایش ${currency.name_fa}`,
    currency,
    values: { ...currency, record_history: true },
    errors: {},
  });
});

router.post('/:id', imageUpload.single('flag_image_file'), verifyCsrf, (req, res, next) => {
  const currency = getCurrencyById(req.params.id);
  if (!currency) return next();

  const { data, errors } = validate(currencySchema, req.body);
  const values = { ...currency, ...req.body };

  if (errors || currencyCodeExists(data?.code ?? '', currency.id)) {
    if (req.file) removeUploadedFile(uploadedFileUrl(req.file.filename));
    return res.status(422).render('admin/currencies/form', {
      title: `ویرایش ${currency.name_fa}`,
      currency,
      values,
      errors: errors ?? { code: 'این کد ارز قبلاً ثبت شده است.' },
    });
  }

  let flagImage = currency.flag_image;
  if (req.file) {
    flagImage = uploadedFileUrl(req.file.filename);
    removeUploadedFile(currency.flag_image);
  } else if (req.body.remove_flag_image === '1') {
    removeUploadedFile(currency.flag_image);
    flagImage = null;
  }

  const { currency: updated, pricesChanged } = updateCurrency(
    currency.id,
    { ...data, flag_image: flagImage },
    req.currentUser.id,
  );
  if (data.record_history && pricesChanged) snapshotPrices('currency', updated, req.currentUser.id);

  req.flash('success', `ارز «${updated.name_fa}» بروزرسانی شد.`);
  return res.redirect('/admin/currencies');
});

router.post('/:id/toggle', (req, res, next) => {
  const currency = getCurrencyById(req.params.id);
  if (!currency) return next();
  setCurrencyActive(currency.id, !currency.is_active, req.currentUser.id);
  req.flash('success', currency.is_active ? 'ارز از سایت پنهان شد.' : 'ارز در سایت منتشر شد.');
  return res.redirect('/admin/currencies');
});

router.post('/:id/delete', (req, res, next) => {
  const currency = getCurrencyById(req.params.id);
  if (!currency) return next();
  removeUploadedFile(currency.flag_image);
  deleteCurrency(currency.id);
  req.flash('success', `ارز «${currency.name_fa}» و تاریخچه آن حذف شد.`);
  return res.redirect('/admin/currencies');
});

router.get('/:id/history', (req, res, next) => {
  const currency = getCurrencyById(req.params.id);
  if (!currency) return next();

  const range = resolveRange({ range: req.query.range || 'month', from: req.query.from, to: req.query.to });
  const page = Number.parseInt(req.query.page, 10) || 1;
  const history = listPriceRecords('currency', {
    parentId: currency.id,
    priceType: ['buy', 'sell', 'transfer'].includes(req.query.type) ? req.query.type : '',
    from: range.from,
    to: range.to,
    page,
  });

  return res.render('admin/currencies/history', {
    title: `تاریخچه نرخ ${currency.name_fa}`,
    currency,
    history,
    range,
    ranges: RANGES,
    type: req.query.type || '',
    series: getPriceSeries('currency', currency.id, { from: range.from, to: range.to }),
    errors: {},
  });
});

export default router;
