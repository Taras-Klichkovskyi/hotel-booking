import { Router } from 'express';
import { db } from '../services/db.js';
import { requireAuth } from '../middleware/auth.js';
import { canCancel, CANCEL_DEADLINE_HOUR } from '../services/booking.js';
import { createBooking } from '../services/createBooking.js';
import { HttpError } from '../utils/httpError.js';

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
  // Адміністратор не бронює «на себе»: бронювання для гостя він оформлює в адмінпанелі (POST /api/admin/bookings).
  if (req.user.role === 'admin') {
    throw new HttpError(403, 'Адміністратор оформлює бронювання для гостя в адмінпанелі');
  }
  const booking = await createBooking(req.body, { userId: req.user.id });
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
