import { Router } from 'express';
import { listCurrencies, getCurrencyById } from '../../models/currencies.js';
import { listCoins, getCoinById } from '../../models/coins.js';
import {
  addPriceRecord,
  deletePriceRecord,
  getPriceRecord,
  listPriceRecords,
  updatePriceRecord,
  PRICE_TYPE_LABELS,
} from '../../models/priceHistory.js';
import { coinPriceRecordSchema, currencyPriceRecordSchema, validate } from '../../validation/schemas.js';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../../utils/format.js';
import { resolveRange, RANGES } from '../../utils/range.js';

const router = Router();

const KINDS = new Set(['currency', 'coin']);
const schemaFor = (kind) => (kind === 'coin' ? coinPriceRecordSchema : currencyPriceRecordSchema);
const parentFor = (kind, id) => (kind === 'coin' ? getCoinById(id) : getCurrencyById(id));

const renderIndex = (req, res, { kind, errors = {}, values = null, status = 200 }) => {
  const range = resolveRange({ range: req.query.range || 'month', from: req.query.from, to: req.query.to });
  const parentId = Number.parseInt(req.query.parent, 10) || null;
  const type = req.query.type || '';
  const history = listPriceRecords(kind, {
    parentId,
    priceType: type,
    from: range.from,
    to: range.to,
    page: Number.parseInt(req.query.page, 10) || 1,
    perPage: 25,
  });

  return res.status(status).render('admin/history/index', {
    title: 'مدیریت تاریخچه قیمت',
    kind,
    parents: kind === 'coin' ? listCoins() : listCurrencies(),
    parentId,
    type,
    range,
    ranges: RANGES,
    history,
    priceTypes: kind === 'coin' ? ['buy', 'sell'] : ['buy', 'sell', 'transfer'],
    priceTypeLabels: PRICE_TYPE_LABELS,
    errors,
    values: values ?? {
      parent_id: parentId || '',
      price_type: 'sell',
      price: '',
      recorded_at: toDateTimeLocalValue(new Date()),
      note: '',
    },
  });
};

router.get('/', (req, res) => {
  const kind = KINDS.has(req.query.kind) ? req.query.kind : 'currency';
  renderIndex(req, res, { kind });
});

router.post('/:kind', (req, res, next) => {
  const kind = req.params.kind;
  if (!KINDS.has(kind)) return next();

  const { data, errors } = validate(schemaFor(kind), req.body);
  if (errors) return renderIndex(req, res, { kind, errors, values: req.body, status: 422 });

  const recordedAt = fromDateTimeLocalValue(data.recorded_at);
  if (!recordedAt) {
    return renderIndex(req, res, {
      kind,
      errors: { recorded_at: 'تاریخ و ساعت معتبر نیست.' },
      values: req.body,
      status: 422,
    });
  }
  if (!parentFor(kind, data.parent_id)) {
    return renderIndex(req, res, { kind, errors: { parent_id: 'مورد انتخاب‌شده یافت نشد.' }, values: req.body, status: 422 });
  }

  addPriceRecord(kind, { ...data, recorded_at: recordedAt }, req.currentUser.id);
  req.flash('success', 'رکورد تاریخچه ثبت شد.');
  return res.redirect(`/admin/history?kind=${kind}&parent=${data.parent_id}`);
});

router.get('/:kind/:id/edit', (req, res, next) => {
  const { kind, id } = req.params;
  if (!KINDS.has(kind)) return next();
  const record = getPriceRecord(kind, id);
  if (!record) return next();

  return res.render('admin/history/edit', {
    title: 'ویرایش رکورد تاریخچه',
    kind,
    record,
    parent: parentFor(kind, record.currency_id ?? record.coin_id),
    priceTypes: kind === 'coin' ? ['buy', 'sell'] : ['buy', 'sell', 'transfer'],
    priceTypeLabels: PRICE_TYPE_LABELS,
    values: {
      price_type: record.price_type,
      price: record.price,
      recorded_at: toDateTimeLocalValue(record.recorded_at),
      note: record.note,
    },
    errors: {},
  });
});

router.post('/:kind/:id', (req, res, next) => {
  const { kind, id } = req.params;
  if (!KINDS.has(kind)) return next();
  const record = getPriceRecord(kind, id);
  if (!record) return next();

  const parentId = record.currency_id ?? record.coin_id;
  const { data, errors } = validate(schemaFor(kind), { ...req.body, parent_id: parentId });
  const recordedAt = errors ? null : fromDateTimeLocalValue(data.recorded_at);

  if (errors || !recordedAt) {
    return res.status(422).render('admin/history/edit', {
      title: 'ویرایش رکورد تاریخچه',
      kind,
      record,
      parent: parentFor(kind, parentId),
      priceTypes: kind === 'coin' ? ['buy', 'sell'] : ['buy', 'sell', 'transfer'],
      priceTypeLabels: PRICE_TYPE_LABELS,
      values: req.body,
      errors: errors ?? { recorded_at: 'تاریخ و ساعت معتبر نیست.' },
    });
  }

  updatePriceRecord(kind, record.id, { ...data, recorded_at: recordedAt }, req.currentUser.id);
  req.flash('success', 'رکورد تاریخچه بروزرسانی شد.');
  return res.redirect(`/admin/history?kind=${kind}&parent=${parentId}`);
});

router.post('/:kind/:id/delete', (req, res, next) => {
  const { kind, id } = req.params;
  if (!KINDS.has(kind)) return next();
  const record = getPriceRecord(kind, id);
  if (!record) return next();

  const parentId = record.currency_id ?? record.coin_id;
  deletePriceRecord(kind, record.id);
  req.flash('success', 'رکورد تاریخچه حذف شد.');
  return res.redirect(`/admin/history?kind=${kind}&parent=${parentId}`);
});

export default router;
