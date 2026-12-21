import { HttpError } from '../utils/httpError.js';
import { isValidDate, nightsBetween, todayStr } from '../utils/dates.js';
import { MAX_NIGHTS } from '../config.js';

// Перевірка періоду проживання. Повертає кількість ночей або кидає HttpError.
export function validateStay(checkIn, checkOut, { allowPast = false } = {}) {
  if (!isValidDate(checkIn) || !isValidDate(checkOut)) {
    throw new HttpError(400, 'Дати мають бути у форматі РРРР-ММ-ДД');
  }
  if (!allowPast && checkIn < todayStr()) {
    throw new HttpError(400, 'Дата заїзду не може бути в минулому');
  }
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1) throw new HttpError(400, 'Дата виїзду має бути пізніше за дату заїзду');
  if (nights > MAX_NIGHTS) throw new HttpError(400, `Максимальна тривалість проживання — ${MAX_NIGHTS} ночей`);
  return nights;
}

// Перевірка промокоду. Повертає промокод або кидає HttpError.
export async function findPromo(db, rawCode, { nights, today }) {
  if (!rawCode) return null;
  const code = String(rawCode).trim().toUpperCase();
  const promo = await db.findOne('promos', { code });
  if (!promo || !promo.active) throw new HttpError(400, 'Промокод не знайдено або він неактивний');
  if (promo.validFrom && today < promo.validFrom) throw new HttpError(400, 'Промокод ще не діє');
  if (promo.validTo && today > promo.validTo) throw new HttpError(400, 'Термін дії промокоду минув');
  if (promo.maxUses && promo.uses >= promo.maxUses) throw new HttpError(400, 'Ліміт використань промокоду вичерпано');
  if (promo.minNights && nights < promo.minNights) {
    throw new HttpError(400, `Промокод діє від ${promo.minNights} ночей`);
  }
  return promo;
}

// Код бронювання для гостя: KZ-РРММДД-XXXX
export function bookingCode(date = new Date()) {
  const d = date.toISOString().slice(2, 10).replace(/-/g, '');
  const rnd = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0');
  return `KZ-${d}-${rnd}`;
}
