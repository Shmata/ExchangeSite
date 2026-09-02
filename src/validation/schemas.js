import { z } from 'zod';
import { toLatinDigits } from '../utils/format.js';

/** Normalises Persian digits/separators before numeric coercion. */
const numeric = (schema) =>
  z.preprocess((value) => {
    if (value === '' || value === null || value === undefined) return undefined;
    const text = toLatinDigits(String(value)).replace(/[,\s٬]/g, '');
    const parsed = Number(text);
    return Number.isFinite(parsed) ? parsed : Number.NaN;
  }, schema);

const trimmed = (max, message = 'این فیلد الزامی است.') =>
  z
    .string({ error: message })
    .trim()
    .min(1, message)
    .max(max, `حداکثر ${max} کاراکتر مجاز است.`);

const optionalText = (max) => z.string().trim().max(max, `حداکثر ${max} کاراکتر مجاز است.`).optional().default('');

const money = numeric(
  z
    .number({ error: 'مقدار عددی معتبر وارد کنید.' })
    .int('مبلغ باید عدد صحیح (تومان) باشد.')
    .min(0, 'مبلغ نمی‌تواند منفی باشد.')
    .max(1_000_000_000_000, 'مبلغ وارد شده بیش از حد بزرگ است.'),
);

const checkbox = z.preprocess((v) => v === true || v === 'on' || v === '1' || v === 1 || v === 'true', z.boolean());

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'نام کاربری را وارد کنید.').max(64),
  password: z.string().min(1, 'رمز عبور را وارد کنید.').max(200),
});

export const currencySchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'کد ارز الزامی است.')
    .max(8)
    .regex(/^[A-Za-z]{2,8}$/, 'کد ارز باید فقط شامل حروف انگلیسی باشد.')
    .transform((v) => v.toUpperCase()),
  slug: z.string().trim().max(80).optional().default(''),
  name_fa: trimmed(80, 'نام فارسی ارز الزامی است.'),
  name_en: trimmed(80, 'نام انگلیسی ارز الزامی است.'),
  symbol: optionalText(8),
  country_fa: optionalText(80),
  flag_emoji: optionalText(16),
  unit_label: z.string().trim().max(20).optional().default('تومان'),
  base_amount: numeric(z.number().int().min(1).max(1_000_000)).optional().default(1),
  buy_price: money,
  sell_price: money,
  transfer_price: money,
  description: optionalText(1000),
  display_order: numeric(z.number().int().min(0).max(9999)).optional().default(0),
  is_active: checkbox.optional().default(false),
  record_history: checkbox.optional().default(false),
});

export const coinSchema = z.object({
  slug: z.string().trim().max(80).optional().default(''),
  name_fa: trimmed(80, 'نام سکه الزامی است.'),
  name_en: optionalText(80),
  description: optionalText(1000),
  unit_label: z.string().trim().max(20).optional().default('تومان'),
  buy_price: money,
  sell_price: money,
  display_order: numeric(z.number().int().min(0).max(9999)).optional().default(0),
  is_active: checkbox.optional().default(false),
  record_history: checkbox.optional().default(false),
});

export const currencyPriceRecordSchema = z.object({
  parent_id: numeric(z.number().int().positive('ارز را انتخاب کنید.')),
  price_type: z.enum(['buy', 'sell', 'transfer'], { error: 'نوع نرخ نامعتبر است.' }),
  price: money,
  recorded_at: z.string().trim().min(1, 'تاریخ و ساعت را وارد کنید.'),
  note: optionalText(200),
});

export const coinPriceRecordSchema = currencyPriceRecordSchema.extend({
  price_type: z.enum(['buy', 'sell'], { error: 'نوع نرخ نامعتبر است.' }),
});

export const faqSchema = z.object({
  question: trimmed(200, 'پرسش الزامی است.'),
  answer: trimmed(2000, 'پاسخ الزامی است.'),
  display_order: numeric(z.number().int().min(0).max(9999)).optional().default(0),
  is_active: checkbox.optional().default(false),
});

export const announcementSchema = z.object({
  title: trimmed(160, 'عنوان اطلاعیه الزامی است.'),
  body: optionalText(2000),
  level: z.enum(['info', 'success', 'warning']).optional().default('info'),
  starts_at: z.string().trim().max(32).optional().default(''),
  ends_at: z.string().trim().max(32).optional().default(''),
  display_order: numeric(z.number().int().min(0).max(9999)).optional().default(0),
  is_active: checkbox.optional().default(false),
});

export const userCreateSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'نام کاربری حداقل ۳ کاراکتر است.')
    .max(64)
    .regex(/^[a-zA-Z0-9._-]+$/, 'نام کاربری فقط می‌تواند شامل حروف انگلیسی، عدد، نقطه، خط تیره و زیرخط باشد.'),
  display_name: trimmed(80, 'نام نمایشی الزامی است.'),
  password: z.string().min(10, 'رمز عبور حداقل ۱۰ کاراکتر باشد.').max(200),
  role: z.enum(['admin', 'editor']),
  is_active: checkbox.optional().default(false),
});

export const userUpdateSchema = userCreateSchema
  .omit({ username: true, password: true })
  .extend({ password: z.union([z.string().min(10, 'رمز عبور حداقل ۱۰ کاراکتر باشد.').max(200), z.literal('')]).optional() });

export const passwordChangeSchema = z
  .object({
    current_password: z.string().min(1, 'رمز فعلی را وارد کنید.'),
    new_password: z.string().min(10, 'رمز جدید حداقل ۱۰ کاراکتر باشد.').max(200),
    confirm_password: z.string().min(1, 'تکرار رمز را وارد کنید.'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: 'رمز جدید و تکرار آن یکسان نیستند.',
    path: ['confirm_password'],
  });

export const convertSchema = z.object({
  from: z.string().trim().min(2).max(8),
  to: z.string().trim().min(2).max(8),
  amount: numeric(
    z.number({ error: 'مبلغ معتبر وارد کنید.' }).positive('مبلغ باید بزرگ‌تر از صفر باشد.').max(1e15, 'مبلغ بیش از حد بزرگ است.'),
  ),
  rate_type: z.enum(['buy', 'sell', 'transfer']).optional().default('sell'),
});

/** Converts a ZodError into a `{ field: message }` map for the templates. */
export function fieldErrors(error) {
  const result = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_';
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}

/** Parses `body` and returns `{ data }` or `{ errors }`. */
export function validate(schema, body) {
  const parsed = schema.safeParse(body);
  return parsed.success ? { data: parsed.data } : { errors: fieldErrors(parsed.error) };
}
