import { Router } from 'express';
import { db } from '../services/db.js';
import { busyRoomIds, activeBookingsForRoom, isRoomAvailable } from '../services/availability.js';
import { validateStay, findPromo } from '../services/booking.js';
import { quoteStay, EXTRAS, SEASONS, WEEKEND_RATE, LONG_STAY, nightPrice } from '../services/pricing.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../utils/httpError.js';
import { toPositiveInt } from '../utils/validate.js';
import { todayStr, addDays, isValidDate } from '../utils/dates.js';

import { ratingsMap, withRating } from '../services/ratings.js';

const router = Router();

const list = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map((x) => String(x).trim()).filter(Boolean);

// GET /api/rooms?checkIn&checkOut&guests&type&minPrice&maxPrice&q&amenities&minRating&minArea&floor&sort&page&limit
router.get('/', async (req, res) => {
  const { checkIn, checkOut, guests, minPrice, maxPrice, q, minRating, minArea, sort = 'price-asc' } = req.query;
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
  const types = list(req.query.type);
  if (types.length) rooms = rooms.filter((r) => types.includes(r.type));
  if (minPrice) rooms = rooms.filter((r) => r.pricePerNight >= Number(minPrice));
  if (maxPrice) rooms = rooms.filter((r) => r.pricePerNight <= Number(maxPrice));
  if (minArea) rooms = rooms.filter((r) => (r.area || 0) >= Number(minArea));
  const floors = list(req.query.floor).map(Number);
  if (floors.length) rooms = rooms.filter((r) => floors.includes(r.floor));
  // Номер має містити ВСІ обрані зручності.
  const amenities = list(req.query.amenities);
  if (amenities.length) rooms = rooms.filter((r) => amenities.every((a) => (r.amenities || []).includes(a)));
  if (q) {
    const needle = String(q).toLowerCase();
    rooms = rooms.filter((r) =>
      [r.title, r.description, r.number, ...(r.amenities || [])].join(' ').toLowerCase().includes(needle),
    );
  }

  const ratings = await ratingsMap();
  let result = rooms.map((r) => withRating(r, ratings));
  if (minRating) result = result.filter((r) => (r.rating || 0) >= Number(minRating));

  const sorters = {
    'price-asc': (a, b) => a.pricePerNight - b.pricePerNight,
    'price-desc': (a, b) => b.pricePerNight - a.pricePerNight,
    rating: (a, b) => (b.rating || 0) - (a.rating || 0) || b.reviewsCount - a.reviewsCount,
    capacity: (a, b) => b.capacity - a.capacity,
    area: (a, b) => (b.area || 0) - (a.area || 0),
  };
  result.sort(sorters[sort] || sorters['price-asc']);

  // Пагінація (якщо передано limit).
  const total = result.length;
  const limit = req.query.limit ? toPositiveInt(req.query.limit, 'limit', { max: 100 }) : total || 1;
  const pages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(req.query.page ? toPositiveInt(req.query.page, 'page', { max: 10000 }) : 1, pages);
  res.json({ rooms: result.slice((page - 1) * limit, page * limit), total, page, pages });
});

// Дані для побудови фільтрів у каталозі: усі зручності, поверхи, діапазон цін.
router.get('/meta/filters', async (_req, res) => {
  const rooms = await db.find('rooms', { active: { $ne: false } });
  const counts = new Map();
  for (const r of rooms) for (const a of r.amenities || []) counts.set(a, (counts.get(a) || 0) + 1);
  const prices = rooms.map((r) => r.pricePerNight);
  res.json({
    amenities: [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })),
    floors: [...new Set(rooms.map((r) => r.floor))].sort((a, b) => a - b),
    minPrice: prices.length ? Math.min(...prices) : 0,
    maxPrice: prices.length ? Math.max(...prices) : 0,
  });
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
  res.json({ room: withRating(room, await ratingsMap()) });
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

// Ціни на кожну ніч у діапазоні (для календаря доступності на сторінці номера).
router.get('/:id/calendar', async (req, res) => {
  const room = await db.findById('rooms', req.params.id);
  if (!room || room.active === false) throw new HttpError(404, 'Номер не знайдено');
  const from = isValidDate(req.query.from) ? req.query.from : todayStr();
  const days = Math.min(Number(req.query.days) || 62, 120);
  const bookings = await activeBookingsForRoom(room.id);
  const result = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    const busy = bookings.some((b) => b.checkIn <= date && date < b.checkOut);
    result.push({ ...nightPrice(room.pricePerNight, date), busy });
  }
  res.json({ days: result });
});

// Правила ціноутворення і додаткові послуги (для форми бронювання).
// Перевірка промокоду ще до вибору дат (nights необов’язковий: без нього умова «мінімум ночей» не перевіряється).
router.get('/meta/promo', async (req, res) => {
  const code = String(req.query.code || '').trim();
  if (!code) throw new HttpError(400, 'Введіть промокод');
  if (!/^[A-Za-z0-9_-]{3,20}$/.test(code)) throw new HttpError(400, 'Промокод складається з латинських літер і цифр');
  const nights = req.query.nights ? toPositiveInt(req.query.nights, 'nights', { max: 365 }) : null;
  const promo = await findPromo(db, code, { nights: nights ?? Infinity, today: todayStr() });
  const { code: c, percent, description, minNights, validTo } = promo;
  res.json({ promo: { code: c, percent, description, minNights, validTo } });
});

router.get('/meta/pricing', (_req, res) => {
  res.json({ extras: EXTRAS, seasons: SEASONS, weekendRate: WEEKEND_RATE, longStay: LONG_STAY });
});

// Перевірка доступності та розрахунок вартості перед бронюванням.
router.get('/:id/quote', async (req, res) => {
  const room = await db.findById('rooms', req.params.id);
  if (!room || room.active === false) throw new HttpError(404, 'Номер не знайдено');
  const { checkIn, checkOut } = req.query;
  const nights = validateStay(checkIn, checkOut);
  const guests = req.query.guests ? toPositiveInt(req.query.guests, 'guests', { max: room.capacity }) : 1;
  const available = await isRoomAvailable(room.id, checkIn, checkOut);
  const promo = await findPromo(db, req.query.promo, { nights, today: todayStr() });
  res.json({ available, ...quoteStay(room, checkIn, checkOut, { guests, extras: list(req.query.extras), promo }) });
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
