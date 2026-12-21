// Механізм ціноутворення: вартість рахується окремо для кожної ночі.
//  1) базова ціна номера × сезонний коефіцієнт × коефіцієнт вихідних (ночі з п’ятниці та суботи);
//  2) знижка за тривале проживання (від 7 ночей — 10%, від 14 — 15%);
//  3) промокод (відсоток від вартості проживання після знижки);
//  4) додаткові послуги (сніданок, паркінг, трансфер, пізній виїзд).
import { addDays } from '../utils/dates.js';

export const WEEKEND_RATE = 1.1; // +10% за ніч з п’ятниці на суботу і з суботи на неділю

// Сезони: [місяць-день від, місяць-день до (включно), коефіцієнт, назва]
export const SEASONS = [
  ['12-20', '12-31', 1.25, 'Новорічні свята'],
  ['01-01', '01-08', 1.25, 'Новорічні свята'],
  ['06-01', '08-31', 1.15, 'Літній сезон'],
  ['11-01', '11-30', 0.9, 'Низький сезон'],
  ['03-01', '03-31', 0.9, 'Низький сезон'],
];

export const LONG_STAY = [
  [14, 0.15],
  [7, 0.1],
];

// Додаткові послуги. per: 'night' — за ніч, 'guestNight' — за гостя за ніч, 'stay' — одноразово.
// includedIf — зручність номера, за якої послуга вже входить у вартість.
export const EXTRAS = {
  breakfast: { label: 'Сніданок', price: 250, per: 'guestNight', includedIf: 'Сніданок' },
  parking: { label: 'Паркінг', price: 200, per: 'night' },
  transfer: { label: 'Трансфер з вокзалу/аеропорту', price: 600, per: 'stay', includedIf: 'Трансфер' },
  lateCheckout: { label: 'Пізній виїзд до 16:00', price: 500, per: 'stay', includedIf: 'Пізній виїзд' },
};

export function seasonFor(date) {
  const md = date.slice(5);
  const s = SEASONS.find(([from, to]) => md >= from && md <= to);
  return s ? { rate: s[2], name: s[3] } : { rate: 1, name: null };
}

export function isWeekendNight(date) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay(); // 5 — п’ятниця, 6 — субота
  return day === 5 || day === 6;
}

// Ціна однієї ночі з датою `date` (дата заїзду в цю ніч).
export function nightPrice(basePrice, date) {
  const season = seasonFor(date);
  const weekend = isWeekendNight(date);
  const price = Math.round(basePrice * season.rate * (weekend ? WEEKEND_RATE : 1));
  return { date, price, season: season.name, weekend };
}

export function longStayRate(nights) {
  const row = LONG_STAY.find(([min]) => nights >= min);
  return row ? row[1] : 0;
}

/**
 * Повний розрахунок вартості.
 * @param room   номер ({ pricePerNight, amenities })
 * @param checkIn, checkOut  дати YYYY-MM-DD
 * @param options { guests, extras: string[], promo: { code, percent } | null }
 */
export function quoteStay(room, checkIn, checkOut, { guests = 1, extras = [], promo = null } = {}) {
  const nightly = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) nightly.push(nightPrice(room.pricePerNight, d));
  const nights = nightly.length;
  const base = nightly.reduce((s, n) => s + n.price, 0);

  const rate = longStayRate(nights);
  const discount = Math.round(base * rate);
  const afterDiscount = base - discount;
  const promoDiscount = promo ? Math.round(afterDiscount * (promo.percent / 100)) : 0;

  const amenities = room.amenities || [];
  const extrasList = [...new Set(extras)]
    .filter((key) => EXTRAS[key])
    .map((key) => {
      const e = EXTRAS[key];
      const included = Boolean(e.includedIf && amenities.includes(e.includedIf));
      const qty = e.per === 'guestNight' ? guests * nights : e.per === 'night' ? nights : 1;
      return { key, label: e.label, unitPrice: e.price, qty, amount: included ? 0 : e.price * qty, included };
    });
  const extrasTotal = extrasList.reduce((s, e) => s + e.amount, 0);

  return {
    nights,
    nightly,
    base,
    longStayRate: rate,
    discount,
    promo: promo ? { code: promo.code, percent: promo.percent, amount: promoDiscount } : null,
    promoDiscount,
    extras: extrasList,
    extrasTotal,
    total: afterDiscount - promoDiscount + extrasTotal,
  };
}
