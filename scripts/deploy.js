#!/usr/bin/env node
/**
 * One-shot install/update step for cPanel (Setup Node.js App → Run JS script → `deploy`)
 * or any shell: creates runtime folders, applies migrations, creates/updates the
 * admin account from ADMIN_* variables and asks Passenger to restart.
 *
 * Usage: npm run deploy
 */
import fs from 'node:fs';
import path from 'node:path';
import config from '../src/config/env.js';
import { runMigrations } from '../src/db/migrate.js';
import { ensureAdmin, loginUrl } from './create-admin.js';
import './vendor-assets.js';

const dataDir = path.dirname(config.databaseFile);
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(config.uploadDir, { recursive: true });
console.log(`✔ مسیر داده: ${dataDir}`);
console.log(`✔ مسیر آپلود: ${config.uploadDir}`);
console.log(`✔ مسیر نصب روی دامنه: ${config.basePath || '/'}`);

runMigrations();

const { username, password, name } = config.bootstrapAdmin;
if (!password) {
  console.log('… ADMIN_PASSWORD تنظیم نشده؛ برای ساخت حساب مدیر «npm run create-admin» را اجرا کنید.');
} else if (password.length < 10) {
  // dotenv cuts the value at an unquoted " #", which is the usual cause here.
  console.error(`✖ ADMIN_PASSWORD فقط ${password.length} کاراکتر خوانده شد (حداقل ۱۰ لازم است).`);
  console.error("   مقدار را در .env داخل تک‌کوتیشن بگذارید و از # و فاصله در آن استفاده نکنید:");
  console.error("   ADMIN_PASSWORD='YourStrongPass123'");
  console.error('   اگر ADMIN_PASSWORD در بخش Environment variables پنل cPanel هم تعریف شده، همان اولویت دارد؛ از آنجا حذف/اصلاح کنید.');
  console.error('   بقیه مراحل استقرار انجام شد؛ پس از اصلاح دوباره «npm run deploy» را اجرا کنید.');
} else {
  const { created } = await ensureAdmin({ username, password, displayName: name });
  console.log(created ? `✔ حساب مدیر «${username}» ساخته شد.` : `✔ رمز حساب «${username}» بازنشانی شد.`);
  console.log('   ورود: ' + loginUrl());
  console.log('⚠ اکنون ADMIN_PASSWORD را از .env حذف کنید.');
}

// Passenger reloads the application whenever this file is touched.
const restartFile = path.join(config.rootDir, 'tmp', 'restart.txt');
fs.mkdirSync(path.dirname(restartFile), { recursive: true });
fs.writeFileSync(restartFile, '');
console.log('✔ درخواست راه‌اندازی مجدد ثبت شد (tmp/restart.txt).');
