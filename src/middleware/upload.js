import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import config from '../config/env.js';

const ALLOWED = new Map([
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['image/webp', '.webp'],
  ['image/svg+xml', '.svg'],
]);

fs.mkdirSync(config.uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, config.uploadDir),
  filename: (req, file, cb) => {
    // Never trust the client-supplied name: build our own random file name.
    const ext = ALLOWED.get(file.mimetype) ?? '.bin';
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
  },
});

export const imageUpload = multer({
  storage,
  limits: { fileSize: config.uploadMaxBytes, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) {
      const error = new Error('فقط تصاویر PNG، JPG، WEBP و SVG مجاز هستند.');
      error.status = 400;
      return cb(error);
    }
    return cb(null, true);
  },
});

/** Public URL for a stored upload. */
export const uploadedFileUrl = (filename) => (filename ? `/uploads/${filename}` : null);

/** Deletes a previously uploaded file, ignoring anything outside the upload dir. */
export function removeUploadedFile(publicPath) {
  if (!publicPath || !publicPath.startsWith('/uploads/')) return;
  const filename = path.basename(publicPath);
  const target = path.join(config.uploadDir, filename);
  if (path.dirname(target) !== path.resolve(config.uploadDir)) return;
  fs.rm(target, { force: true }, () => {});
}
