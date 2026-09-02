#!/usr/bin/env node
/**
 * Creates (or updates) an administrator account.
 *
 * Usage:
 *   npm run create-admin -- --username admin --name "مدیر سامانه" --password "..."
 *   npm run create-admin                # falls back to ADMIN_* variables in .env
 *
 * Passing the password on the command line can leak it into the shell history;
 * prefer setting ADMIN_PASSWORD in `.env` for real deployments.
 */
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import config from '../src/config/env.js';
import { runMigrations } from '../src/db/migrate.js';
import { createUser, getUserByUsername, updateUser } from '../src/models/users.js';

const parseArgs = () => {
  const args = process.argv.slice(2);
  const result = {};
  for (let i = 0; i < args.length; i += 1) {
    const key = args[i];
    if (!key.startsWith('--')) continue;
    result[key.slice(2)] = args[i + 1]?.startsWith('--') ? '' : args[i + 1] ?? '';
  }
  return result;
};

async function main() {
  runMigrations({ silent: true });

  const args = parseArgs();
  const username = args.username || config.bootstrapAdmin.username;
  const displayName = args.name || config.bootstrapAdmin.name;
  let password = args.password || config.bootstrapAdmin.password;

  if (!password) {
    const rl = readline.createInterface({ input: stdin, output: stdout });
    password = (await rl.question(`رمز عبور برای «${username}» را وارد کنید: `)).trim();
    rl.close();
  }

  if (password.length < 10) {
    console.error('✖ رمز عبور باید حداقل ۱۰ کاراکتر باشد.');
    process.exit(1);
  }

  const existing = getUserByUsername(username);
  if (existing) {
    await updateUser(existing.id, { displayName, role: 'admin', isActive: true, password }, existing.id);
    console.log(`✔ حساب «${username}» بروزرسانی شد (نقش: مدیر کل).`);
  } else {
    await createUser({ username, password, displayName, role: 'admin', isActive: true });
    console.log(`✔ حساب مدیر «${username}» ساخته شد.`);
  }
  console.log('   ورود: ' + (config.appUrl || `http://127.0.0.1:${config.port}`) + config.basePath + '/admin/login');
  if (config.isProduction && !config.appUrl) {
    console.warn('⚠ APP_URL در .env تنظیم نشده؛ آدرس بالا فقط برای اجرای محلی معتبر است.');
  }
}

main().catch((error) => {
  console.error('✖ خطا در ساخت حساب مدیر:', error.message);
  process.exit(1);
});
