import { Router } from 'express';
import { db } from '../services/db.js';
import { requireAuth } from '../middleware/auth.js';
import { isRoomAvailable, withRoomLock } from '../services/availability.js';
import { validateStay, findPromo, bookingCode, canCancel, CANCEL_DEADLINE_HOUR } from '../services/booking.js';
import { quoteStay } from '../services/pricing.js';
import { todayStr } from '../utils/dates.js';
import { HttpError } from '../utils/httpError.js';
import { requireFields, toPositiveInt } from '../utils/validate.js';

const router = Router();
router.use(requireAuth);

async function withRoom(b) {
  const room = await db.findById('rooms', b.roomId);
  return {
    ...b,
    canCancel: canCancel(b),
    room: room && { id: room.id, number: room.number, title: room.title, type: room.type, image: room.image },
  };
}

router.get('/my', async (req, res) => {
  const list = await db.find('bookings', { userId: req.user.id });
  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ bookings: await Promise.all(list.map(withRoom)) });
});

router.post('/', async (req, res) => {
  requireFields(req.body, ['roomId', 'checkIn', 'checkOut', 'guests']);
  const { roomId, checkIn, checkOut } = req.body;
  const room = await db.findById('rooms', roomId);
  if (!room || room.active === false) throw new HttpError(404, 'Номер не знайдено');
  const nights = validateStay(checkIn, checkOut);
  const guests = toPositiveInt(req.body.guests, 'guests', { max: room.capacity });
  const extras = Array.isArray(req.body.extras) ? req.body.extras.map(String) : [];
  const promo = await findPromo(db, req.body.promo, { nights, today: todayStr() });
  const price = quoteStay(room, checkIn, checkOut, { guests, extras, promo });
  const booking = await withRoomLock(roomId, async () => {
    if (!(await isRoomAvailable(roomId, checkIn, checkOut))) {
      throw new HttpError(409, 'Номер уже заброньовано на обрані дати');
    }
    return db.insert('bookings', {
      code: bookingCode(),
      userId: req.user.id,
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
      note: String(req.body.note || '').trim().slice(0, 500),
      status: 'pending',
    });
  });
  if (promo) await db.update('promos', promo.id, { uses: (promo.uses || 0) + 1 });
  res.status(201).json({ booking: await withRoom(booking) });
});

router.patch('/:id/cancel', async (req, res) => {
  const booking = await db.findById('bookings', req.params.id);
  if (!booking || booking.userId !== req.user.id) throw new HttpError(404, 'Бронювання не знайдено');
  if (!['pending', 'confirmed'].includes(booking.status)) {
    throw new HttpError(400, 'Це бронювання вже не можна скасувати');
  }
  if (!canCancel(booking)) {
    throw new HttpError(400, `Скасувати бронювання можна до ${CANCEL_DEADLINE_HOUR}:00 дня заїзду`);
  }
  const updated = await db.update('bookings', booking.id, { status: 'cancelled' });
  res.json({ booking: await withRoom(updated) });
});

export default router;
