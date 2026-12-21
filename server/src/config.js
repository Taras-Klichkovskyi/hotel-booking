import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const ROOT_DIR = path.resolve(__dirname, '..');
export const PORT = Number(process.env.PORT) || 3001;
export const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
export const JWT_EXPIRES_IN = '7d';
export const DATA_DIR = path.resolve(ROOT_DIR, process.env.DATA_DIR || 'data');
export const CLIENT_DIST = path.resolve(ROOT_DIR, '..', 'client', 'dist');
export const MAX_NIGHTS = 30;
// Хмарна БД: рядок підключення MongoDB Atlas (mongodb+srv://...). Якщо не задано — JSON-файли.
export const MONGODB_URI = process.env.MONGODB_URI || '';
export const MONGODB_DB = process.env.MONGODB_DB || '';
// Обліковий запис адміністратора. Пароль на публічному сайті задається змінною ADMIN_PASSWORD.
export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@hotel.ua').toLowerCase();
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
