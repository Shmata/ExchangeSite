import { Router } from 'express';
import { verifyCsrf } from '../../middleware/csrf.js';
import { imageUpload, removeUploadedFile, uploadedFileUrl } from '../../middleware/upload.js';
import { createCoin, deleteCoin, getCoinById, listCoins, setCoinActive, updateCoin } from '../../models/coins.js';
import { getPriceSeries, listPriceRecords, snapshotPrices } from '../../models/priceHistory.js';
import { coinSchema, validate } from '../../validation/schemas.js';
import { resolveRange, RANGES } from '../../utils/range.js';

const router = Router();

const formDefaults = {
  slug: '',
  name_fa: '',
  name_en: '',
  description: '',
  unit_label: 'تومان',
  buy_price: '',
  sell_price: '',
  display_order: 0,
  is_active: true,
  record_history: true,
};

router.get('/', (req, res) => {
  res.render('admin/coins/list', {
    title: 'مدیریت سکه‌ها',
    coins: listCoins({ search: String(req.query.q || ''), sort: String(req.query.sort || 'order') }),
    q: req.query.q || '',
  });
});

router.get('/new', (req, res) => {
  res.render('admin/coins/form', { title: 'افزودن سکه', coin: null, values: formDefaults, errors: {} });
});

router.post('/', imageUpload.single('image_file'), verifyCsrf, (req, res) => {
  const { data, errors } = validate(coinSchema, req.body);
  if (errors) {
    if (req.file) removeUploadedFile(uploadedFileUrl(req.file.filename));
    return res.status(422).render('admin/coins/form', {
      title: 'افزودن سکه',
      coin: null,
      values: { ...formDefaults, ...req.body },
      errors,
    });
  }

  const created = createCoin(
    { ...data, image_path: req.file ? uploadedFileUrl(req.file.filename) : null },
    req.currentUser.id,
  );
  if (data.record_history) snapshotPrices('coin', created, req.currentUser.id);

  req.flash('success', `سکه «${created.name_fa}» ثبت شد.`);
  return res.redirect('/admin/coins');
});

router.get('/:id/edit', (req, res, next) => {
  const coin = getCoinById(req.params.id);
  if (!coin) return next();
  return res.render('admin/coins/form', {
    title: `ویرایش ${coin.name_fa}`,
    coin,
    values: { ...coin, record_history: true },
    errors: {},
  });
});

router.post('/:id', imageUpload.single('image_file'), verifyCsrf, (req, res, next) => {
  const coin = getCoinById(req.params.id);
  if (!coin) return next();

  const { data, errors } = validate(coinSchema, req.body);
  if (errors) {
    if (req.file) removeUploadedFile(uploadedFileUrl(req.file.filename));
    return res.status(422).render('admin/coins/form', {
      title: `ویرایش ${coin.name_fa}`,
      coin,
      values: { ...coin, ...req.body },
      errors,
    });
  }

  let imagePath = coin.image_path;
  if (req.file) {
    imagePath = uploadedFileUrl(req.file.filename);
    removeUploadedFile(coin.image_path);
  } else if (req.body.remove_image === '1') {
    removeUploadedFile(coin.image_path);
    imagePath = null;
  }

  const { coin: updated, pricesChanged } = updateCoin(coin.id, { ...data, image_path: imagePath }, req.currentUser.id);
  if (data.record_history && pricesChanged) snapshotPrices('coin', updated, req.currentUser.id);

  req.flash('success', `سکه «${updated.name_fa}» بروزرسانی شد.`);
  return res.redirect('/admin/coins');
});

router.post('/:id/toggle', (req, res, next) => {
  const coin = getCoinById(req.params.id);
  if (!coin) return next();
  setCoinActive(coin.id, !coin.is_active, req.currentUser.id);
  req.flash('success', coin.is_active ? 'سکه از سایت پنهان شد.' : 'سکه در سایت منتشر شد.');
  return res.redirect('/admin/coins');
});

router.post('/:id/delete', (req, res, next) => {
  const coin = getCoinById(req.params.id);
  if (!coin) return next();
  removeUploadedFile(coin.image_path);
  deleteCoin(coin.id);
  req.flash('success', `سکه «${coin.name_fa}» و تاریخچه آن حذف شد.`);
  return res.redirect('/admin/coins');
});

router.get('/:id/history', (req, res, next) => {
  const coin = getCoinById(req.params.id);
  if (!coin) return next();

  const range = resolveRange({ range: req.query.range || 'month', from: req.query.from, to: req.query.to });
  const history = listPriceRecords('coin', {
    parentId: coin.id,
    priceType: ['buy', 'sell'].includes(req.query.type) ? req.query.type : '',
    from: range.from,
    to: range.to,
    page: Number.parseInt(req.query.page, 10) || 1,
  });

  return res.render('admin/coins/history', {
    title: `تاریخچه قیمت ${coin.name_fa}`,
    coin,
    history,
    range,
    ranges: RANGES,
    type: req.query.type || '',
    series: getPriceSeries('coin', coin.id, { from: range.from, to: range.to }),
    errors: {},
  });
});

export default router;
