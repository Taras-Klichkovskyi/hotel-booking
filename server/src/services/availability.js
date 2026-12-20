import { db } from './db.js';

export const ACTIVE_STATUSES = ['pending', 'confirmed'];

// Фільтр «бронювання перетинається з періодом [checkIn, checkOut)»:
// b.checkIn < checkOut і b.checkOut > checkIn (дати у форматі YYYY-MM-DD порівнюються як рядки).
const overlapFilter = (checkIn, checkOut) => ({
  status: { $in: ACTIVE_STATUSES },
  checkIn: { $lt: checkOut },
  checkOut: { $gt: checkIn },
});

export async function activeBookingsForRoom(roomId) {
  return db.find('bookings', { roomId, status: { $in: ACTIVE_STATUSES } });
}

export async function isRoomAvailable(roomId, checkIn, checkOut, excludeBookingId = null) {
  const filter = { roomId, ...overlapFilter(checkIn, checkOut) };
  if (excludeBookingId) filter.id = { $ne: excludeBookingId };
  return !(await db.findOne('bookings', filter));
}

export async function busyRoomIds(checkIn, checkOut) {
  const bookings = await db.find('bookings', overlapFilter(checkIn, checkOut));
  return new Set(bookings.map((b) => b.roomId));
}

// Послідовне виконання бронювань одного номера, щоб два одночасні запити
// не заброньовали ті самі дати (перевірка + запис виконуються без перемежування).
const locks = new Map();
export async function withRoomLock(roomId, fn) {
  const prev = locks.get(roomId) || Promise.resolve();
  let release;
  const next = new Promise((r) => (release = r));
  const chain = prev.then(() => next);
  locks.set(roomId, chain);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (locks.get(roomId) === chain) locks.delete(roomId);
  }
}
