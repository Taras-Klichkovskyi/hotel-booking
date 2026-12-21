import { Router } from 'express';
import { db } from '../services/db.js';
import { busyRoomIds, activeBookingsForRoom, isRoomAvailable } from '../services/availability.js';
import { validateStay, calcPrice } from '../services/booking.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../utils/httpError.js';
import { toPositiveInt } from '../utils/validate.js';
import { todayStr } from '../utils/dates.js';

const router = Router();

async function withRating(room) {
  const reviews = await db.find('reviews', { roomId: room.id });
  const rating = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null;
  return { ...room, rating: rating && Math.round(rating * 10) / 10, reviewsCount: reviews.length };
}

// GET /api/rooms?checkIn&checkOut&guests&type&minPrice&maxPrice&q&sort
router.get('/', async (req, res) => {
  const { checkIn, checkOut, guests, type, minPrice, maxPrice, q, sort = 'price-asc' } = req.query;
  let rooms = await db.find('rooms', { active: { $ne: false } });

  if (checkIn || checkOut) {
    validateStay(checkIn, checkOut);
    const busy = await busyRoomIds(checkIn, checkOut);
    rooms = rooms.filter((r) => !busy.has(r.id));
  }
  if (guests) {
    const g = toPositiveInt(guests, 'guests', { max: 20 });
    rooms = rooms.filter((r) => r.capacity >= g);
  }
  if (type) rooms = rooms.filter((r) => r.type === type);
  if (minPrice) rooms = rooms.filter((r) => r.pricePerNight >= Number(minPrice));
  if (maxPrice) rooms = rooms.filter((r) => r.pricePerNight <= Number(maxPrice));
  if (q) {
    const needle = String(q).toLowerCase();
    rooms = rooms.filter((r) =>
      [r.title, r.description, r.number, ...(r.amenities || [])].join(' ').toLowerCase().includes(needle),
    );
  }

  let result = await Promise.all(rooms.map(withRating));
  const sorters = {
    'price-asc': (a, b) => a.pricePerNight - b.pricePerNight,
    'price-desc': (a, b) => b.pricePerNight - a.pricePerNight,
    rating: (a, b) => (b.rating || 0) - (a.rating || 0),
    capacity: (a, b) => b.capacity - a.capacity,
  };
  result = result.sort(sorters[sort] || sorters['price-asc']);
  res.json({ rooms: result, total: result.length });
});

// Останні відгуки гостей для головної сторінки.
router.get('/reviews/latest', async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 6, 20);
  const [reviews, users, rooms] = await Promise.all([db.find('reviews', { rating: { $gte: 4 } }), db.all('users'), db.all('rooms')]);
  res.json({
    reviews: reviews
      .filter((r) => r.text)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map((r) => {
        const room = rooms.find((x) => x.id === r.roomId);
        return { ...r, userName: users.find((u) => u.id === r.userId)?.name || 'Гість', room: room && { id: room.id, title: room.title } };
      }),
  });
});

// Загальні показники готелю для сторінки «Про готель».
router.get('/summary/public', async (_req, res) => {
  const [rooms, reviews, bookings] = await Promise.all([
    db.find('rooms', { active: { $ne: false } }),
    db.all('reviews'),
    db.find('bookings', { status: 'completed' }),
  ]);
  res.json({
    rooms: rooms.length,
    reviews: reviews.length,
    rating: reviews.length ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10 : null,
    guests: bookings.reduce((s, b) => s + b.guests, 0),
    minPrice: rooms.length ? Math.min(...rooms.map((r) => r.pricePerNight)) : 0,
  });
});

router.get('/:id', async (req, res) => {
  const room = await db.findById('rooms', req.params.id);
  if (!room || room.active === false) throw new HttpError(404, 'Номер не знайдено');
  res.json({ room: await withRating(room) });
});

// Зайняті періоди (без персональних даних) — для календаря на сторінці номера.
router.get('/:id/busy', async (req, res) => {
  const today = todayStr();
  const bookings = await activeBookingsForRoom(req.params.id);
  res.json({
    busy: bookings
      .filter((b) => b.checkOut > today)
      .map((b) => ({ checkIn: b.checkIn, checkOut: b.checkOut }))
      .sort((a, b) => a.checkIn.localeCompare(b.checkIn)),
  });
});

// Перевірка доступності та розрахунок вартості перед бронюванням.
router.get('/:id/quote', async (req, res) => {
  const room = await db.findById('rooms', req.params.id);
  if (!room || room.active === false) throw new HttpError(404, 'Номер не знайдено');
  const { checkIn, checkOut } = req.query;
  const nights = validateStay(checkIn, checkOut);
  const available = await isRoomAvailable(room.id, checkIn, checkOut);
  res.json({ available, nights, ...calcPrice(room.pricePerNight, nights) });
});

router.get('/:id/reviews', async (req, res) => {
  const reviews = await db.find('reviews', { roomId: req.params.id });
  const users = await db.all('users');
  res.json({
    reviews: reviews
      .map((r) => ({ ...r, userName: users.find((u) => u.id === r.userId)?.name || 'Гість' }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  });
});

// Відгук може залишити лише користувач із завершеним (або минулим підтвердженим) проживанням.
router.post('/:id/reviews', requireAuth, async (req, res) => {
  const room = await db.findById('rooms', req.params.id);
  if (!room) throw new HttpError(404, 'Номер не знайдено');
  const rating = toPositiveInt(req.body.rating, 'rating', { min: 1, max: 5 });
  const text = String(req.body.text || '').trim().slice(0, 1000);
  const today = todayStr();
  const stayed = await db.findOne('bookings', {
    roomId: room.id,
    userId: req.user.id,
    $or: [{ status: 'completed' }, { status: 'confirmed', checkOut: { $lte: today } }],
  });
  if (!stayed) throw new HttpError(403, 'Відгук можна залишити лише після проживання в цьому номері');
  if (await db.findOne('reviews', { roomId: room.id, userId: req.user.id })) {
    throw new HttpError(409, 'Ви вже залишили відгук про цей номер');
  }
  const review = await db.insert('reviews', { roomId: room.id, userId: req.user.id, rating, text });
  res.status(201).json({ review: { ...review, userName: req.user.name } });
});

export default router;
