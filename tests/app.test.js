import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const testDir = path.join(rootDir, 'data', 'test');

fs.rmSync(testDir, { recursive: true, force: true });
fs.mkdirSync(testDir, { recursive: true });

process.env.NODE_ENV = 'test';
process.env.DATABASE_FILE = path.join(testDir, 'test.sqlite');
process.env.UPLOAD_DIR = path.join(testDir, 'uploads');
process.env.SESSION_SECRET = 'test-secret-value-for-automated-tests';
process.env.LOGIN_RATE_MAX_ATTEMPTS = '100';

const { createApp } = await import('../src/app.js');
const { runMigrations } = await import('../src/db/migrate.js');
const { seedSampleData } = await import('../src/db/seed.js');
const { createUser } = await import('../src/models/users.js');

runMigrations({ silent: true });
seedSampleData({ silent: true });
const ADMIN_PASSWORD = 'test-password-123456';
await createUser({ username: 'tester', password: ADMIN_PASSWORD, displayName: 'کاربر تست', role: 'admin' });

const app = createApp();
const server = app.listen(0);
await new Promise((resolve) => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

test.after(() => server.close());

/** Minimal cookie jar so the admin session survives between requests. */
function createClient() {
  const cookies = new Map();
  return {
    async request(url, options = {}) {
      const headers = new Headers(options.headers || {});
      if (cookies.size) {
        headers.set('cookie', [...cookies].map(([k, v]) => `${k}=${v}`).join('; '));
      }
      const response = await fetch(`${base}${url}`, { ...options, headers, redirect: 'manual' });
      for (const raw of response.headers.getSetCookie?.() ?? []) {
        const [pair] = raw.split(';');
        const index = pair.indexOf('=');
        cookies.set(pair.slice(0, index), pair.slice(index + 1));
      }
      return response;
    },
    async csrfToken(url) {
      const response = await this.request(url);
      const html = await response.text();
      const match = html.match(/name="_csrf" value="([^"]+)"/);
      assert.ok(match, `CSRF token not found on ${url}`);
      return match[1];
    },
  };
}

test('public pages render successfully', async () => {
  const pages = ['/', '/currencies', '/coins', '/calculator', '/faq', '/guide', '/contact'];
  for (const page of pages) {
    const response = await fetch(`${base}${page}`);
    assert.equal(response.status, 200, `${page} should return 200`);
    const html = await response.text();
    assert.match(html, /<html lang="fa" dir="rtl">/);
  }
});

test('currency detail page exposes chart data and history', async () => {
  const response = await fetch(`${base}/currencies/us-dollar?range=month`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /id="chart-config"/);
  assert.match(html, /دلار آمریکا/);
});

test('unknown routes return a translated 404 page', async () => {
  const response = await fetch(`${base}/does-not-exist`);
  assert.equal(response.status, 404);
  assert.match(await response.text(), /صفحه/);
});

test('API returns active currencies and converts amounts', async () => {
  const list = await (await fetch(`${base}/api/currencies`)).json();
  assert.ok(list.data.length >= 5);

  const usd = list.data.find((item) => item.code === 'USD');
  const convert = await (
    await fetch(`${base}/api/convert?from=USD&to=IRT&amount=100&rate_type=sell`)
  ).json();
  assert.equal(convert.result, usd.sell_price * 100);
  assert.equal(convert.rate_type, 'sell');
});

test('API rejects invalid conversion input', async () => {
  const negative = await fetch(`${base}/api/convert?from=USD&to=IRT&amount=-5`);
  assert.equal(negative.status, 400);

  const identical = await fetch(`${base}/api/convert?from=USD&to=USD&amount=5`);
  assert.equal(identical.status, 422);

  const unknown = await fetch(`${base}/api/convert?from=XYZ&to=IRT&amount=5`);
  assert.equal(unknown.status, 422);
});

test('conversion accepts Persian digits', async () => {
  const response = await fetch(`${base}/api/convert?from=USD&to=IRT&amount=۱۰&rate_type=buy`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.amount, 10);
});

test('admin routes require authentication', async () => {
  const response = await fetch(`${base}/admin/currencies`, { redirect: 'manual' });
  assert.equal(response.status, 302);
  assert.match(response.headers.get('location'), /\/admin\/login/);
});

test('login rejects wrong credentials and accepts valid ones', async () => {
  const client = createClient();
  const token = await client.csrfToken('/admin/login');

  const bad = await client.request('/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, username: 'tester', password: 'wrong-password' }).toString(),
  });
  assert.equal(bad.status, 401);

  const good = await client.request('/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, username: 'tester', password: ADMIN_PASSWORD }).toString(),
  });
  assert.equal(good.status, 302);
  assert.equal(good.headers.get('location'), '/admin');

  const dashboard = await client.request('/admin');
  assert.equal(dashboard.status, 200);
});

test('state-changing admin requests without a CSRF token are rejected', async () => {
  const client = createClient();
  const token = await client.csrfToken('/admin/login');
  await client.request('/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, username: 'tester', password: ADMIN_PASSWORD }).toString(),
  });

  const response = await client.request('/admin/content/faqs', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ question: 'بدون توکن', answer: 'باید رد شود' }).toString(),
  });
  assert.equal(response.status, 403);
});

test('admin can create a currency and it appears on the public site', async () => {
  const client = createClient();
  const loginToken = await client.csrfToken('/admin/login');
  await client.request('/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: loginToken, username: 'tester', password: ADMIN_PASSWORD }).toString(),
  });

  const token = await client.csrfToken('/admin/currencies/new');
  const created = await client.request('/admin/currencies', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      _csrf: token,
      code: 'SEK',
      name_fa: 'کرون سوئد',
      name_en: 'Swedish Krona',
      buy_price: '۱۹٬۵۰۰',
      sell_price: '20000',
      transfer_price: '19700',
      display_order: '9',
      is_active: '1',
      record_history: '1',
    }).toString(),
  });
  assert.equal(created.status, 302);

  const api = await (await fetch(`${base}/api/currencies`)).json();
  const sek = api.data.find((item) => item.code === 'SEK');
  assert.ok(sek, 'the new currency should be published');
  assert.equal(sek.buy_price, 19500, 'Persian digits should be normalised');

  const history = await (await fetch(`${base}/api/currencies/${sek.slug}/history`)).json();
  assert.ok(history.series.sell.length >= 1, 'creating with history should store a snapshot');
});

test('duplicate currency codes are rejected', async () => {
  const client = createClient();
  const loginToken = await client.csrfToken('/admin/login');
  await client.request('/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: loginToken, username: 'tester', password: ADMIN_PASSWORD }).toString(),
  });

  const token = await client.csrfToken('/admin/currencies/new');
  const response = await client.request('/admin/currencies', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      _csrf: token,
      code: 'USD',
      name_fa: 'تکراری',
      name_en: 'Duplicate',
      buy_price: '1',
      sell_price: '1',
      transfer_price: '1',
    }).toString(),
  });
  assert.equal(response.status, 422);
  assert.match(await response.text(), /قبلاً ثبت شده است/);
});

test('user supplied content is escaped in the public output', async () => {
  const client = createClient();
  const loginToken = await client.csrfToken('/admin/login');
  await client.request('/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: loginToken, username: 'tester', password: ADMIN_PASSWORD }).toString(),
  });

  const token = await client.csrfToken('/admin/content/faqs');
  await client.request('/admin/content/faqs', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      _csrf: token,
      question: '<script>alert(1)</script>',
      answer: 'پاسخ آزمایشی',
      is_active: '1',
    }).toString(),
  });

  const html = await (await fetch(`${base}/faq`)).text();
  assert.ok(!html.includes('<script>alert(1)</script>'), 'script tags must be escaped');
  assert.match(html, /&lt;script&gt;/);
});
