import { HttpError } from './httpError.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function requireFields(body, fields) {
  const missing = fields.filter((f) => body?.[f] === undefined || body?.[f] === null || body?.[f] === '');
  if (missing.length) throw new HttpError(400, `Не заповнені поля: ${missing.join(', ')}`, { missing });
}

export function isEmail(s) {
  return typeof s === 'string' && EMAIL_RE.test(s);
}

export function toPositiveInt(v, name, { min = 1, max = 1e9 } = {}) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `Поле «${name}» має бути цілим числом від ${min} до ${max}`);
  }
  return n;
}

export function toPositiveNumber(v, name) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) throw new HttpError(400, `Поле «${name}» має бути додатним числом`);
  return n;
}
