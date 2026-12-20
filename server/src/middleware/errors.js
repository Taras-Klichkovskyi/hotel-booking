import { HttpError } from '../utils/httpError.js';

export function notFoundApi(_req, _res, next) {
  next(new HttpError(404, 'Ресурс не знайдено'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Некоректний JSON у запиті' });
  }
  const status = err instanceof HttpError ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    error: status === 500 ? 'Внутрішня помилка сервера' : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
}
