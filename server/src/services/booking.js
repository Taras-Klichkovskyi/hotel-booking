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

// Розрахунок вартості: ціна за ніч × ночі, знижка 10% від 7 ночей.
export function calcPrice(pricePerNight, nights) {
  const base = pricePerNight * nights;
  const discount = nights >= 7 ? Math.round(base * 0.1) : 0;
  return { base, discount, total: base - discount };
}
