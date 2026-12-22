import { Router } from 'express';
import { db } from '../services/db.js';
import { requireAuth, requireRole, publicUser } from '../middleware/auth.js';
import { HttpError } from '../utils/httpError.js';
import { requireFields, toPositiveInt, toPositiveNumber, isEmail } from '../utils/validate.js';
import { todayStr, isValidDate } from '../utils/dates.js';
import { createBooking } from '../services/createBooking.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

export const ROOM_TYPES = ['standard', 'deluxe', 'suite', 'family'];
const BOOKING_STATUSES = ['pending', 'confirmed', 'cancelled', 'completed'];

// Дохід і кількість ночей за останні 6 місяців (за датою заїзду).
function monthlyStats(bookings) {
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push(d.toISOString().slice(0, 7));
  }
  return months.map((month) => {
    const list = bookings.filter((b) => b.checkIn.startsWith(month) && ['confirmed', 'completed'].includes(b.status));
    return {
      month,
      bookings: list.length,
      nights: list.reduce((s, b) => s + b.nights, 0),
      revenue: list.reduce((s, b) => s + b.totalPrice, 0),
    };
  });
}

// ---- Статистика ----
router.get('/stats', async (_req, res) => {
  const [rooms, bookings, users] = await Promise.all([db.all('rooms'), db.all('bookings'), db.all('users')]);
  const today = todayStr();
  const active = bookings.filter((b) => ['pending', 'confirmed'].includes(b.status));
  const occupiedNow = new Set(active.filter((b) => b.checkIn <= today && b.checkOut > today).map((b) => b.roomId));
  const revenue = bookings
    .filter((b) => ['confirmed', 'completed'].includes(b.status))
    .reduce((s, b) => s + b.totalPrice, 0);
  const byStatus = Object.fromEntries(BOOKING_STATUSES.map((s) => [s, bookings.filter((b) => b.status === s).length]));
  const activeRooms = rooms.filter((r) => r.active !== false).length;
  res.json({
    rooms: rooms.length,
    activeRooms,
    users: users.length,
    bookings: bookings.length,
    byStatus,
    revenue,
    occupiedNow: occupiedNow.size,
    occupancyRate: activeRooms ? Math.round((occupiedNow.size / activeRooms) * 100) : 0,
    upcomingCheckIns: active.filter((b) => b.checkIn >= today).length,
    monthly: monthlyStats(bookings),
    byType: ROOM_TYPES.map((type) => {
      const ids = new Set(rooms.filter((r) => r.type === type).map((r) => r.id));
      const list = bookings.filter((b) => ids.has(b.roomId) && ['confirmed', 'completed'].includes(b.status));
      return { type, bookings: list.length, revenue: list.reduce((s, b) => s + b.totalPrice, 0) };
    }),
    newMessages: (await db.find('messages', { status: 'new' })).length,
  });
});

// ---- Бронювання ----
router.get('/bookings', async (req, res) => {
  const { status } = req.query;
  const q = String(req.query.q || '').trim().toLowerCase();
  const [bookings, rooms, users] = await Promise.all([db.all('bookings'), db.all('rooms'), db.all('users')]);
  const list = bookings
    .filter((b) => !status || b.status === status)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((b) => {
      const room = rooms.find((r) => r.id === b.roomId);
      const user = users.find((u) => u.id === b.userId);
      return {
        ...b,
        room: room && { id: room.id, number: room.number, title: room.title },
        user: user ? { id: user.id, name: user.name, email: user.email, phone: user.phone } : b.guest && { id: null, ...b.guest },
      };
    })
    .filter((b) => !q || [b.code, b.user?.name, b.user?.email, b.user?.phone, b.room?.number, b.room?.title].join(' ').toLowerCase().includes(q));
  res.json({ bookings: list });
});

// Бронювання за телефонним дзвінком: адміністратор оформлює його для гостя, статус одразу «Підтверджено».
// Якщо email гостя збігається з зареєстрованим клієнтом, бронювання з’явиться і в його кабінеті.
router.post('/bookings', async (req, res) => {
  const g = req.body.guest || {};
  const name = String(g.name || '').trim().slice(0, 100);
  const phone = String(g.phone || '').trim().slice(0, 30);
  const email = String(g.email || '').trim().toLowerCase();
  if (name.length < 2) throw new HttpError(400, 'Вкажіть ім’я гостя');
  if (!/^[+\d][\d\s()-]{6,}$/.test(phone)) throw new HttpError(400, 'Вкажіть коректний телефон гостя');
  if (email && !isEmail(email)) throw new HttpError(400, 'Некоректний email гостя');
  const user = email ? await db.findOne('users', { email }) : null;
  const booking = await createBooking(req.body, {
    userId: user && user.role !== 'admin' ? user.id : null,
    guest: { name, phone, email: email || null },
    status: 'confirmed',
    source: 'phone',
    createdBy: req.user.id,
  });
  res.status(201).json({ booking });
});

router.patch('/bookings/:id', async (req, res) => {
  const { status } = req.body;
  if (!BOOKING_STATUSES.includes(status)) throw new HttpError(400, 'Невідомий статус бронювання');
  const booking = await db.update('bookings', req.params.id, { status });
  if (!booking) throw new HttpError(404, 'Бронювання не знайдено');
  res.json({ booking });
});

// ---- Номери ----
function parseRoom(body, partial = false) {
  if (!partial) requireFields(body, ['number', 'title', 'type', 'pricePerNight', 'capacity']);
  const room = {};
  if (body.number !== undefined) room.number = String(body.number).trim();
  if (body.title !== undefined) room.title = String(body.title).trim();
  if (body.type !== undefined) {
    if (!ROOM_TYPES.includes(body.type)) throw new HttpError(400, 'Невідомий тип номера');
    room.type = body.type;
  }
  if (body.description !== undefined) room.description = String(body.description).trim();
  if (body.pricePerNight !== undefined) room.pricePerNight = toPositiveNumber(body.pricePerNight, 'pricePerNight');
  if (body.capacity !== undefined) room.capacity = toPositiveInt(body.capacity, 'capacity', { max: 20 });
  if (body.beds !== undefined) room.beds = String(body.beds).trim();
  if (body.area !== undefined) room.area = Number(body.area) || 0;
  if (body.floor !== undefined) room.floor = Number(body.floor) || 0;
  if (body.image !== undefined) room.image = String(body.image).trim();
  if (body.gallery !== undefined) {
    room.gallery = (Array.isArray(body.gallery) ? body.gallery : String(body.gallery).split(/[\n,]/))
      .map((a) => String(a).trim())
      .filter(Boolean)
      .slice(0, 10);
  }
  if (body.amenities !== undefined) {
    room.amenities = (Array.isArray(body.amenities) ? body.amenities : String(body.amenities).split(','))
      .map((a) => String(a).trim())
      .filter(Boolean);
  }
  if (body.active !== undefined) room.active = Boolean(body.active);
  return room;
}

router.get('/rooms', async (_req, res) => {
  const rooms = await db.all('rooms');
  res.json({ rooms: rooms.sort((a, b) => a.number.localeCompare(b.number, 'uk', { numeric: true })) });
});

router.post('/rooms', async (req, res) => {
  const data = parseRoom(req.body);
  if (await db.findOne('rooms', { number: data.number })) {
    throw new HttpError(409, 'Номер з таким номером кімнати вже існує');
  }
  const room = await db.insert('rooms', { amenities: [], gallery: [], description: '', image: '', active: true, ...data });
  res.status(201).json({ room });
});

router.put('/rooms/:id', async (req, res) => {
  const data = parseRoom(req.body, true);
  if (data.number && (await db.findOne('rooms', { number: data.number, id: { $ne: req.params.id } }))) {
    throw new HttpError(409, 'Номер з таким номером кімнати вже існує');
  }
  const room = await db.update('rooms', req.params.id, data);
  if (!room) throw new HttpError(404, 'Номер не знайдено');
  res.json({ room });
});

router.delete('/rooms/:id', async (req, res) => {
  const hasActive = await db.findOne(
    'bookings',
    { roomId: req.params.id, status: { $in: ['pending', 'confirmed'] }, checkOut: { $gt: todayStr() } },
  );
  if (hasActive) {
    throw new HttpError(409, 'Номер має активні бронювання. Деактивуйте його замість видалення');
  }
  if (!(await db.remove('rooms', req.params.id))) throw new HttpError(404, 'Номер не знайдено');
  res.status(204).end();
});

// ---- Промокоди ----
function parsePromo(body, partial = false) {
  if (!partial) requireFields(body, ['code', 'percent']);
  const p = {};
  if (body.code !== undefined) {
    p.code = String(body.code).trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,20}$/.test(p.code)) throw new HttpError(400, 'Код: 3–20 латинських літер, цифр, - або _');
  }
  if (body.percent !== undefined) p.percent = toPositiveInt(body.percent, 'percent', { min: 1, max: 50 });
  if (body.description !== undefined) p.description = String(body.description).trim().slice(0, 200);
  for (const k of ['validFrom', 'validTo']) {
    if (body[k] !== undefined) {
      if (body[k] && !isValidDate(body[k])) throw new HttpError(400, `Некоректна дата ${k}`);
      p[k] = body[k] || null;
    }
  }
  if (body.maxUses !== undefined) p.maxUses = body.maxUses ? toPositiveInt(body.maxUses, 'maxUses', { max: 100000 }) : null;
  if (body.minNights !== undefined) p.minNights = body.minNights ? toPositiveInt(body.minNights, 'minNights', { max: 30 }) : null;
  if (body.active !== undefined) p.active = Boolean(body.active);
  return p;
}

router.get('/promos', async (_req, res) => {
  const list = await db.all('promos');
  res.json({ promos: list.sort((a, b) => a.code.localeCompare(b.code)) });
});

router.post('/promos', async (req, res) => {
  const data = parsePromo(req.body);
  if (await db.findOne('promos', { code: data.code })) throw new HttpError(409, 'Такий промокод уже існує');
  const promo = await db.insert('promos', { description: '', validFrom: null, validTo: null, maxUses: null, minNights: null, active: true, uses: 0, ...data });
  res.status(201).json({ promo });
});

router.put('/promos/:id', async (req, res) => {
  const data = parsePromo(req.body, true);
  if (data.code && (await db.findOne('promos', { code: data.code, id: { $ne: req.params.id } }))) {
    throw new HttpError(409, 'Такий промокод уже існує');
  }
  const promo = await db.update('promos', req.params.id, data);
  if (!promo) throw new HttpError(404, 'Промокод не знайдено');
  res.json({ promo });
});

router.delete('/promos/:id', async (req, res) => {
  if (!(await db.remove('promos', req.params.id))) throw new HttpError(404, 'Промокод не знайдено');
  res.status(204).end();
});

// ---- Звернення з форми «Контакти» ----
router.get('/messages', async (_req, res) => {
  const list = await db.all('messages');
  res.json({ messages: list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
});

router.patch('/messages/:id', async (req, res) => {
  if (!['new', 'answered'].includes(req.body.status)) throw new HttpError(400, 'Невідомий статус');
  const message = await db.update('messages', req.params.id, { status: req.body.status });
  if (!message) throw new HttpError(404, 'Повідомлення не знайдено');
  res.json({ message });
});

router.delete('/messages/:id', async (req, res) => {
  if (!(await db.remove('messages', req.params.id))) throw new HttpError(404, 'Повідомлення не знайдено');
  res.status(204).end();
});

// ---- Користувачі ----
router.get('/users', async (_req, res) => {
  const [users, bookings] = await Promise.all([db.all('users'), db.all('bookings')]);
  res.json({
    users: users.map((u) => ({ ...publicUser(u), bookingsCount: bookings.filter((b) => b.userId === u.id).length })),
  });
});

router.patch('/users/:id', async (req, res) => {
  if (req.params.id === req.user.id) throw new HttpError(400, 'Не можна змінювати власну роль або блокування');
  const patch = {};
  if (req.body.role !== undefined) {
    if (!['user', 'admin'].includes(req.body.role)) throw new HttpError(400, 'Невідома роль');
    patch.role = req.body.role;
  }
  if (req.body.blocked !== undefined) patch.blocked = Boolean(req.body.blocked);
  const user = await db.update('users', req.params.id, patch);
  if (!user) throw new HttpError(404, 'Користувача не знайдено');
  res.json({ user: publicUser(user) });
});

export default router;
