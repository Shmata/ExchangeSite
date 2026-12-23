# صرافی | Exchange
استفاده از وب اپلیکیشن صرافی منتشر شده در این ریپازیتوری برای عموم آزاد است و آموزش نصب و استفاده از آن در پایین صفحه توضیح داده شد. 
در صورت نیاز به اپلیکیشن موبایل برای این پنل صرافی لطفا با ایمیل من در تماس باشید
sh.mata (at) outlook .com

وب‌سایت اطلاع‌رسانی نرخ ارز و سکه به همراه پنل مدیریت امن — کاملاً فارسی و راست‌چین (RTL).

<img width="1912" height="4320" alt="screencapture-flexiai-ca-exchange-2026-12-22-19_33_47" src="https://github.com/user-attachments/assets/6516bc39-9fc7-4533-a216-944a41e9edb1" />


> **توجه حقوقی:** این برنامه فقط نرخ‌های *اعلامی* صرافی را نمایش می‌دهد. هیچ تراکنش مالی، پرداخت آنلاین،
> احراز هویت مشتری یا انتقال وجهی در آن پیاده‌سازی نشده است و نرخ‌ها لحظه‌ای/رسمی نیستند.

---

## Stack

| لایه | فناوری |
| --- | --- |
| Runtime | Node.js ≥ ۲۰٫۱۱ (تست‌شده روی ۲۴) |
| Server | Express 4 + EJS (server-side rendering) |
| Database | SQLite (better-sqlite3) + migrations |
| Auth | express-session + connect-sqlite3 + bcrypt (۱۲ round) |
| Validation | Zod (server-side) |
| Charts | Chart.js 4 (bar chart) |
| Font | Vazirmatn (self-hosted در `public/fonts/`) |

بدون هیچ CDN خارجی؛ همه دارایی‌ها به‌صورت محلی سرو می‌شوند (سازگار با CSP سخت‌گیرانه).

---

## نصب و راه‌اندازی

```powershell
npm install
Copy-Item .env.example .env      # سپس مقادیر را ویرایش کنید
npm run setup                    # = migrate + seed (داده نمونه)
npm run create-admin             # ساخت اولین حساب مدیر
npm start                        # http://127.0.0.1:3000
```

برای توسعه: `npm run dev` (با `--watch`).

### ساخت حساب مدیر
<img width="782" height="956" alt="Screenshot 2026-12-22 182928" src="https://github.com/user-attachments/assets/79a0d69d-bccd-44e6-a0d9-6fdfa6e2ef9e" />


```powershell
# رمز به‌صورت تعاملی پرسیده می‌شود (توصیه‌شده)
npm run create-admin -- --username admin --name "مدیر سامانه"

# یا از ADMIN_USERNAME / ADMIN_PASSWORD / ADMIN_NAME در .env استفاده می‌کند
npm run create-admin
```

اجرای مجدد همین دستور برای یک نام کاربری موجود، رمز آن را بازنشانی می‌کند.
حداقل طول رمز ۱۰ کاراکتر است. ورود از `‎/admin/login`.

### داده نمونه و داده تولید

هر ردیف ساخته‌شده توسط seed با `is_sample = 1` علامت‌گذاری می‌شود.

```powershell
npm run seed          # افزودن داده نمونه (موارد موجود دست‌نخورده می‌مانند)
npm run seed:reset    # حذف داده نمونه قبلی و ساخت دوباره
node src/db/seed.js --purge   # فقط حذف داده نمونه (پیش از راه‌اندازی واقعی)
```

---

## متغیرهای محیطی (`.env`)

| متغیر | پیش‌فرض | توضیح |
| --- | --- | --- |
| `NODE_ENV` | `production` | اگر تنظیم نشود پیش‌فرض production است (fail-safe)؛ برای توسعه محلی حتماً `development` را در `.env` بگذارید |
| `PORT` / `HOST` | `3000` / `0.0.0.0` | آدرس سرور (Passenger معمولاً خودش مدیریت می‌کند) |
| `APP_URL` | — | آدرس عمومی سایت (بدون `/` انتهایی)؛ فقط برای نمایش لینک صحیح ورود در `create-admin` |
| `BASE_PATH` | خودکار | فقط اگر سایت زیر یک زیرپوشه اجرا می‌شود؛ زیر Passenger/cPanel از `PASSENGER_BASE_URI` خوانده می‌شود |
| `TRUST_PROXY` | `0` (زیر Passenger: `1`) | اگر پشت nginx/traefik هستید `1` کنید |
| `DATABASE_FILE` | `./data/mirdamad.sqlite` | مسیر پایگاه داده |
| `SESSION_SECRET` | — | **در production اجباری**؛ رشته تصادفی بلند |
| `SESSION_NAME` | `mirdamad.sid` | نام کوکی نشست |
| `SESSION_TTL_MINUTES` | `120` | طول عمر نشست |
| `COOKIE_SECURE` | `0` | در production خودکار `1` می‌شود |
| `LOGIN_RATE_WINDOW_MINUTES` / `LOGIN_RATE_MAX_ATTEMPTS` | `15` / `8` | محدودسازی نرخ ورود |
| `ACCOUNT_LOCK_THRESHOLD` / `ACCOUNT_LOCK_MINUTES` | `10` / `15` | قفل موقت حساب |
| `UPLOAD_DIR` / `UPLOAD_MAX_BYTES` | `./public/uploads` / `1MB` | آپلود تصویر پرچم و سکه |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` / `ADMIN_NAME` | — | فقط برای `create-admin` |

تولید یک secret مناسب:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## ساختار پایگاه داده

مهاجرت: [src/db/migrations/001_initial_schema.sql](src/db/migrations/001_initial_schema.sql)
(اجرا با `npm run migrate`؛ جدول `schema_migrations` وضعیت را نگه می‌دارد).

| جدول | نکات کلیدی |
| --- | --- |
| `users` | `username` یکتا (case-insensitive)، `password_hash` (bcrypt)، نقش `admin`/`editor`، `failed_attempts`، `locked_until` |
| `currencies` | `code` و `slug` یکتا، قیمت خرید/فروش/حواله (INTEGER تومان)، `base_amount`، `display_order`، `is_active`، `is_sample`، `rates_updated_at` |
| `currency_price_history` | FK به `currencies` با `ON DELETE CASCADE`، `price_type ∈ {buy, sell, transfer}`، `recorded_at` ایندکس‌شده |
| `coins` | `slug` یکتا، قیمت خرید/فروش، `image_path`، `display_order`، `is_active` |
| `coin_price_history` | FK به `coins` با CASCADE، `price_type ∈ {buy, sell}` |
| `site_settings` | key/value با گروه‌بندی (`general`, `home`, `contact`, `social`, `guide`) |
| `faqs` | پرسش/پاسخ + ترتیب + وضعیت انتشار |
| `announcements` | عنوان/متن/سطح + بازه نمایش `starts_at`/`ends_at` |

سایر نکات:

- همه جدول‌ها `created_at`, `updated_at` و در صورت لزوم `created_by`, `updated_by` (FK به `users`) دارند.
- ایندکس‌ها: کد ارز، slug، `(is_active, display_order)`، `(parent_id, price_type, recorded_at)` و `recorded_at`.
- مبالغ به‌صورت **عدد صحیح تومان** ذخیره می‌شوند تا خطای اعشار شناور رخ ندهد.
- حذف ارز/سکه، تاریخچه آن را نیز حذف می‌کند؛ برای حفظ داده از «پنهان کردن» (`is_active = 0`) استفاده کنید.

---

## مسیرها

### عمومی

| مسیر | توضیح |
| --- | --- |
| `/` | صفحه اصلی (هیرو، کارت نرخ‌ها، جدول ارز، سکه، ماشین حساب، سوالات متداول) |
| `/currencies` | جدول کامل نرخ ارز با جستجو، فیلتر و مرتب‌سازی |
| `/currencies/:slug` | نمودار و تاریخچه نرخ ارز |
| `/coins` , `/coins/:slug` | قیمت و تاریخچه سکه |
| `/calculator` | ماشین حساب تبدیل ارز |
| `/guide`, `/faq`, `/contact` | راهنما، پرسش‌های متداول، تماس |

### API (فقط خواندنی، عمومی، rate-limited)

| مسیر | خروجی |
| --- | --- |
| `GET /api/currencies` | فهرست ارزهای فعال |
| `GET /api/currencies/:slug/history?range=day\|week\|month\|quarter\|year\|custom&from=&to=&types=buy,sell,transfer` | سری زمانی نمودار |
| `GET /api/coins` , `GET /api/coins/:slug/history` | معادل سکه |
| `GET /api/convert?from=USD&to=IRT&amount=100&rate_type=sell` | نتیجه تبدیل + نرخ و زمان بروزرسانی |

### پنل مدیریت (`/admin`, نیازمند ورود)

`/admin` داشبورد • `/admin/currencies` CRUD ارز + `/:id/history`
`/admin/coins` CRUD سکه + `/:id/history` • `/admin/history` مدیریت رکوردهای تاریخچه (افزودن/ویرایش/حذف/فیلتر)
`/admin/content` تنظیمات سایت • `/admin/content/faqs` • `/admin/content/announcements`
`/admin/users` مدیریت کاربران (فقط نقش `admin`) • `/admin/profile` تغییر رمز

---

## امنیت

- رمزها با **bcrypt (cost 12)** ذخیره می‌شوند؛ هیچ‌جا متن ساده یا MD5/SHA-1 استفاده نشده است.
- **CSRF**: توکن هم‌زمان‌ساز در نشست + مقایسه `timingSafeEqual` برای همه درخواست‌های تغییر‌دهنده حالت
  (فرم‌های multipart پس از multer با `verifyCsrf` بررسی می‌شوند).
- **SQL Injection**: تمام کوئری‌ها با prepared statement و پارامتر نام‌دار اجرا می‌شوند.
- **XSS**: خروجی قالب‌ها با `<%= %>` (escape) رندر می‌شود؛ داده‌های نمودار داخل `<script type="application/json">`
  با فرار `<` قرار می‌گیرند. CSP: `script-src 'self'` (بدون inline script).
- **Rate limiting**: ورود (۸ تلاش/۱۵ دقیقه)، API (۱۲۰/دقیقه)، نوشتن در پنل (۹۰/دقیقه)؛ به‌علاوه قفل موقت حساب.
- **نشست**: کوکی `httpOnly`, `sameSite=lax`, `secure` در production، بازتولید شناسه پس از ورود (session fixation).
- **آپلود**: فقط PNG/JPG/WEBP/SVG، حداکثر ۱ مگابایت، نام فایل تصادفی تولیدشده در سرور.
- **مجوزها**: نقش `editor` به نرخ‌ها و محتوا دسترسی دارد؛ مدیریت کاربران مخصوص نقش `admin` است و
  همیشه حداقل یک مدیر فعال باقی می‌ماند.
- **Helmet**: CSP، `frameAncestors: none`، `referrerPolicy: same-origin` و سایر هدرهای امنیتی.
- مقادیر حساس فقط از `.env` خوانده می‌شوند و به فرانت‌اند ارسال نمی‌شوند.

---

## تست

```powershell
npm test
```

پوشش تست‌های خودکار ([tests/app.test.js](tests/app.test.js)) — ۱۲ تست، همه سبز:

1. رندر همه صفحات عمومی (وضعیت ۲۰۰ و `dir="rtl"`).
2. صفحه جزئیات ارز شامل داده نمودار و تاریخچه.
3. صفحه ۴۰۴ فارسی.
4. `‎/api/currencies` و صحت محاسبه `‎/api/convert`.
5. رد ورودی نامعتبر (مبلغ منفی، مبدأ=مقصد، ارز ناشناس).
6. پذیرش ارقام فارسی در ماشین حساب.
7. ریدایرکت مسیرهای مدیریتی برای کاربر ناشناس.
8. رد رمز اشتباه و پذیرش ورود صحیح.
9. رد درخواست بدون توکن CSRF (۴۰۳).
10. ساخت ارز از پنل و انتشار آن در سایت + ثبت خودکار تاریخچه.
11. رد کد ارز تکراری (۴۲۲).
12. escape شدن محتوای کاربر (XSS).

تست‌های دستی انجام‌شده: همه ۲۳ صفحه پنل مدیریت (۲۰۰)، ارسال فرم multipart با/بدون CSRF (۳۰۲ / ۴۰۳)،
ساخت سکه، ثبت و ویرایش تاریخچه، ذخیره تنظیمات، ساخت اطلاعیه، سیاست رمز عبور (۴۲۲ برای رمز کوتاه)،
محدودیت نقش (`editor` → `/admin/users` = ۴۰۳)، محاسبه ماشین حساب در مرورگر و رندر نمودار Chart.js.

---

## راهنمای کار با پنل

**افزودن ارز:** `‎/admin/currencies/new` → نام فارسی/انگلیسی، کد (مثلاً `USD`)، پرچم (اموجی یا تصویر)،
نرخ خرید/فروش/حواله به تومان، ترتیب نمایش، «منتشرشده». گزینه «ثبت خودکار نرخ‌های فعلی در تاریخچه»
یک snapshot در تاریخچه ذخیره می‌کند (هنگام ویرایش فقط اگر نرخ تغییر کرده باشد).

**افزودن سکه:** `‎/admin/coins/new` — مشابه ارز، با قیمت خرید/فروش و تصویر اختیاری.

**تاریخچه:** `‎/admin/history` (یا دکمه «تاریخچه» در فهرست) — انتخاب ارز/سکه، نوع نرخ، مبلغ و
تاریخ/ساعت (به وقت تهران) برای ثبت دستی رکورد؛ امکان ویرایش، حذف و فیلتر بر اساس مورد، نوع و بازه.

**محتوا:** `‎/admin/content` برای اطلاعات تماس، ساعات کاری، شبکه‌های اجتماعی، متن‌های صفحه اصلی و راهنما؛
`‎/admin/content/faqs` و `‎/admin/content/announcements` برای پرسش‌ها و اطلاعیه‌ها.

---

## استقرار (Deployment)

```powershell
$env:NODE_ENV="production"
npm ci --omit=dev
npm run migrate
node src/db/seed.js --purge     # حذف داده نمونه
npm run create-admin
npm start                        # پشت nginx با TRUST_PROXY=1
```

نکات: پوشه‌های `data/` (پایگاه داده و نشست‌ها) و `public/uploads/` باید در بکاپ قرار گیرند؛
`SESSION_SECRET` قوی تنظیم شود؛ TLS در لایه reverse proxy پایان یابد.

### استقرار روی cPanel (Setup Node.js App)

**نیازی به ساخت دیتابیس یا کاربر دیتابیس در cPanel نیست.** این پروژه از SQLite استفاده می‌کند که
یک فایل ساده است (`data/mirdamad.sqlite`) و با اجرای `npm run migrate` روی سرور ساخته می‌شود؛
بخش MySQL / phpMyAdmin اصلاً درگیر نمی‌شود.

**پیش‌نیاز:** هاست باید «Setup Node.js App» (Node.js Selector / Passenger) داشته باشد و
Node ≥ ۲۰ ارائه کند. اگر این گزینه در cPanel وجود ندارد، اجرای این برنامه روی آن هاست ممکن نیست.

۱. **آپلود فایل‌ها** — همه پروژه به‌جز `node_modules/`، `data/`، `.env` و `public/uploads/*`
   در مسیری خارج از `public_html` قرار گیرد، مثلاً `/home/USER/apps/mirdamad`.

۲. **ساخت اپلیکیشن** در cPanel → *Setup Node.js App* → *Create Application*:

   | فیلد | مقدار |
   | --- | --- |
   | Node.js version | ۲۰ یا بالاتر |
   | Application mode | Production |
   | Application root | `apps/mirdamad` |
   | Application URL | دامنه یا زیردامنه موردنظر (یا یک زیرپوشه، مثلاً `example.com/Exchange`) |
   | Application startup file | `passenger.cjs` |

   فایل [passenger.cjs](passenger.cjs) یک shim است تا Passenger بتواند پروژه ESM را بارگذاری کند.

   **نکته مهم:** اگر Application URL را یک **زیرپوشه** انتخاب کردید (نه دامنه/زیردامنه کامل)، حتماً
   `BASE_PATH` را در مرحله بعد برابر همان زیرپوشه تنظیم کنید (مثلاً `BASE_PATH=/Exchange`)؛ در غیر این
   صورت لینک‌های داخلی، فایل‌های CSS/JS/فونت/تصویر (`/css/...`، `/js/...`، `/fonts/...`) و ریدایرکت‌های
   ورود به آدرس ریشه دامنه اشاره می‌کنند نه به زیرپوشه، و صفحه سفید/۴۰۴ یا استایل نیامده مشاهده می‌کنید.

   همه دارایی‌های ثابت داخل پوشه `public/` قرار دارند و آدرس هر فایل دقیقاً برابر مسیر آن روی دیسک است
   (`public/css/site.css` → `/css/site.css`). فونت‌های Vazirmatn و باندل Chart.js با اسکریپت
   `npm run vendor` از `node_modules` داخل `public/` کپی می‌شوند؛ این کار به‌صورت خودکار پس از
   `npm install` و در `npm run deploy` هم انجام می‌شود. اگر این فایل‌ها در `public/` نباشند، فونت‌ها و
   نمودارها روی سرور بارگذاری نمی‌شوند.

۳. **متغیرهای محیطی** — یا از بخش *Environment variables* همان صفحه، یا با آپلود فایل `.env`
   در ریشه اپلیکیشن (سپس `chmod 600 .env`):

   ```ini
   NODE_ENV=production
   APP_URL=https://your-domain.example.com
   COOKIE_SECURE=1
   SESSION_SECRET=<رشته تصادفی بلند>
   DATABASE_FILE=/home/USER/mirdamad-data/mirdamad.sqlite
   ADMIN_USERNAME=admin
   ADMIN_PASSWORD='<رمز حداقل ۱۰ کاراکتری؛ پس از استقرار حذف شود>'
   ```

   `BASE_PATH` و `TRUST_PROXY` لازم نیستند؛ Passenger مسیر نصب را خودش اعلام می‌کند. `APP_URL` را **بدون**
   زیرپوشه بنویسید (در غیر این صورت آدرس ورود مانند `/Exchange/Exchange/admin` چاپ می‌شود).
   `PORT` را تنظیم نکنید؛ Passenger خودش پورت را مدیریت می‌کند. مقدارهایی که در پنل
   *Environment variables* تعریف شوند بر `.env` اولویت دارند؛ یک کلید را در هر دو جا تعریف نکنید.

۴. **نصب وابستگی‌ها** — دکمه *Run NPM Install* در همان صفحه، یا در ترمینال با فعال‌سازی
   محیط مجازی (دستور `source /home/USER/nodevenv/.../bin/activate` که cPanel نمایش می‌دهد):

   ```bash
   cd ~/apps/mirdamad
   npm ci --omit=dev
   # اگر better-sqlite3 باینری آماده پیدا نکرد:
   npm rebuild better-sqlite3 --build-from-source
   ```

۵. **آماده‌سازی پایگاه داده** — یک دستور کافی است (یا در cPanel: *Run JS script* → `deploy`):

   ```bash
   npm run deploy      # ساخت پوشه‌ها + migrate + ساخت مدیر از ADMIN_* + restart
   # npm run seed      # فقط اگر داده نمونه می‌خواهید
   ```

   پس از موفقیت، `ADMIN_PASSWORD` را از `.env` حذف کنید. برای تغییر رمز بعداً:
   `npm run create-admin -- --username admin`.

۶. **دسترسی‌ها**:

   ```bash
   chmod 700 /home/USER/mirdamad-data
   chmod 755 ~/apps/mirdamad/public/uploads
   chmod 600 ~/apps/mirdamad/.env
   ```

۷. **SSL** را با AutoSSL فعال کنید و ریدایرکت HTTPS را در *Domains → Force HTTPS Redirect* روشن کنید
   (چون `COOKIE_SECURE=1` است، بدون HTTPS ورود به پنل کار نمی‌کند).

**بکاپ:** فقط دو مسیر مهم است — فایل `mirdamad.sqlite` (و `sessions.sqlite` کنار آن) و پوشه
`public/uploads/`. کپی ساده فایل کافی است.

**بروزرسانی نسخه:** فایل‌ها را جایگزین کنید، سپس `npm ci --omit=dev` و `npm run deploy` را اجرا کنید.

---

## موارد باقی‌مانده (باید توسط کسب‌وکار تکمیل شود)

اطلاعات زیر در حال حاضر **جای‌نگهدار** است و باید از `‎/admin/content` وارد شود:

- تلفن‌ها (`۰۲۱-۰۰۰۰۰۰۰۰`)، ایمیل (`info@example.com`)، نشانی دقیق و لینک نقشه
- ساعات کاری واقعی و شماره واتس‌اپ/موبایل
- لینک شبکه‌های اجتماعی (تلگرام، اینستاگرام، لینکدین)
- متن‌های «درباره ما»، راهنمای خرید و فروش، و متن سلب مسئولیت مطابق تأیید حقوقی
- شماره مجوز/ثبت صرافی در صورت نیاز به نمایش
- رنگ‌های نهایی برند و لوگو (در حال حاضر پالت سرمه‌ای/طلایی و مونوگرام «م» استفاده شده است)
- نرخ‌های نمونه باید با `node src/db/seed.js --purge` حذف و نرخ‌های واقعی وارد شوند
It's NodeJS project 
-
  منبع نرخ در صورت نیاز به بروزرسانی خودکار (در حال حاضر فقط ورود دستی پیاده‌سازی شده است)
