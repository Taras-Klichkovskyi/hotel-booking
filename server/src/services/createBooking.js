// Спільна логіка створення бронювання: клієнтом на сайті та адміністратором за телефонним дзвінком.
import { db } from './db.js';
import { isRoomAvailable, withRoomLock } from './availability.js';
import { validateStay, findPromo, bookingCode } from './booking.js';
import { quoteStay } from './pricing.js';
import { todayStr } from '../utils/dates.js';
import { HttpError } from '../utils/httpError.js';
import { requireFields, toPositiveInt } from '../utils/validate.js';

/**
 * @param body   { roomId, checkIn, checkOut, guests, extras[], promo, note }
 * @param owner  { userId, guest, status, source, createdBy } — для кого і ким створено
 */
export async function createBooking(body, { userId = null, guest = null, status = 'pending', source = 'site', createdBy = null }) {
  requireFields(body, ['roomId', 'checkIn', 'checkOut', 'guests']);
  const { roomId, checkIn, checkOut } = body;
  const room = await db.findById('rooms', roomId);
  if (!room || room.active === false) throw new HttpError(404, 'Номер не знайдено');
  const nights = validateStay(checkIn, checkOut);
  const guests = toPositiveInt(body.guests, 'guests', { max: room.capacity });
  const extras = Array.isArray(body.extras) ? body.extras.map(String) : [];
  const promo = await findPromo(db, body.promo, { nights, today: todayStr() });
  const price = quoteStay(room, checkIn, checkOut, { guests, extras, promo });
  const booking = await withRoomLock(roomId, async () => {
    if (!(await isRoomAvailable(roomId, checkIn, checkOut))) {
      throw new HttpError(409, 'Номер уже заброньовано на обрані дати');
    }
    return db.insert('bookings', {
      code: bookingCode(),
      userId,
      guest,
      source,
      createdBy,
      roomId,
      checkIn,
      checkOut,
      guests,
      nights,
      pricePerNight: room.pricePerNight,
      accommodation: price.base,
      discount: price.discount,
      promoCode: promo ? promo.code : null,
      promoDiscount: price.promoDiscount,
      extras: price.extras.map(({ key, label, amount, included }) => ({ key, label, amount, included })),
      extrasTotal: price.extrasTotal,
      totalPrice: price.total,
      note: String(body.note || '').trim().slice(0, 500),
      status,
    });
  });
  if (promo) await db.update('promos', promo.id, { uses: (promo.uses || 0) + 1 });
  return booking;
}
