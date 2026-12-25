import { randomBytes } from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { env } from '../../config/env';
import { badRequest } from '../../domain/errors';

const UPLOAD_PATH = path.resolve(process.cwd(), env.uploadDir);
fs.mkdirSync(UPLOAD_PATH, { recursive: true });

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_PATH),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `dish-${Date.now()}-${randomBytes(4).toString('hex')}${ext}`);
  },
});

/** Image upload for menu items. Returns a public `/uploads/<file>` URL. */
export const uploadImage = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) {
      return cb(badRequest('Only JPEG, PNG, WEBP, GIF or AVIF images are allowed'));
    }
    return cb(null, true);
  },
});

export { UPLOAD_PATH };
