import { Router } from 'express';
import { db } from '../services/db.js';
import { requireAuth, requireRole, publicUser } from '../middleware/auth.js';
import { HttpError } from '../utils/httpError.js';
import { requireFields, toPositiveInt, toPositiveNumber } from '../utils/validate.js';
import { todayStr } from '../utils/dates.js';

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
        user: user && { id: user.id, name: user.name, email: user.email, phone: user.phone },
      };
    });
  res.json({ bookings: list });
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
