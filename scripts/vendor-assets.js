#!/usr/bin/env node
/**
 * Copies the third-party browser assets (Vazirmatn webfonts, Chart.js bundle)
 * from node_modules into `public/`.
 *
 * They must live under `public/` because that is the only directory a
 * Passenger/cPanel deployment is guaranteed to expose: `node_modules` there is
 * a symlink into the Node virtualenv outside the domain folder, so serving
 * files from it fails on the server even though it works locally.
 *
 * Runs automatically on `npm install` (postinstall) and `npm run deploy`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(rootDir, 'public');
const modulesDir = path.join(rootDir, 'node_modules');

const FONT_WEIGHTS = ['Regular', 'Medium', 'SemiBold', 'Bold'];

const assets = [
  ...FONT_WEIGHTS.map((weight) => ({
    from: path.join(modulesDir, 'vazirmatn', 'fonts', 'webfonts', `Vazirmatn-${weight}.woff2`),
    to: path.join(publicDir, 'fonts', `Vazirmatn-${weight}.woff2`),
  })),
  {
    from: path.join(modulesDir, 'chart.js', 'dist', 'chart.umd.min.js'),
    to: path.join(publicDir, 'vendor', 'chart.js', 'chart.umd.min.js'),
  },
];

let copied = 0;
const missing = [];

for (const { from, to } of assets) {
  if (!fs.existsSync(from)) {
    missing.push(path.relative(rootDir, from));
    continue;
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  copied += 1;
}

console.log(`✔ ${copied} فایل استاتیک از node_modules در public/ کپی شد.`);

if (missing.length) {
  console.warn('⚠ فایل‌های زیر در node_modules پیدا نشدند؛ اگر نسخه‌های قبلی در public/ موجود باشند استفاده می‌شوند:');
  for (const file of missing) console.warn(`   - ${file}`);
}
