// Інтеграційні тести REST API: сервер запускається на випадковому порту.
// За замовчуванням дані — у тимчасовій папці (JSON-файли).
// Якщо задано TEST_MONGODB_URI, той самий набір тестів виконується з MongoDB (окрема тимчасова база).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'hotel-test-'));
process.env.DATA_DIR = tmp;
const { createApp } = await import('../src/app.js');
const { seed } = await import('../src/seed.js');
const { todayStr, addDays } = await import('../src/utils/dates.js');
const { db } = await import('../src/services/db.js');
const MONGO = process.env.TEST_MONGODB_URI || '';
const mongoDb = `hotel_test_${Date.now()}`;

let server;
let base;
const t = todayStr();

async function api(method, url, { token, body } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

const login = async (email, password) => (await api('POST', '/api/auth/login', { body: { email, password } })).data.token;

before(async () => {
  await db.connect({ mongoUri: MONGO, mongoDb, dataDir: tmp });
  console.log(`Тести API: ${db.description}`);
  await seed();
  server = createApp({ logging: false }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.close();
  if (MONGO) {
    const { MongoClient } = await import('mongodb');
    const c = await new MongoClient(MONGO).connect();
    await c.db(mongoDb).dropDatabase();
    await c.close();
  }
  await db.close();
  await fs.rm(tmp, { recursive: true, force: true });
});

test('GET /api/health', async () => {
  const { status, data } = await api('GET', '/api/health');
  assert.equal(status, 200);
  assert.equal(data.status, 'ok');
  assert.equal(data.storage, MONGO ? 'mongodb' : 'file');
});

test('реєстрація, повторна реєстрація і вхід', async () => {
  const body = { name: 'Тест', email: 'test@example.com', password: 'secret1' };
  const r1 = await api('POST', '/api/auth/register', { body });
  assert.equal(r1.status, 201);
  assert.ok(r1.data.token);
  assert.equal(r1.data.user.passwordHash, undefined);
  const r2 = await api('POST', '/api/auth/register', { body });
  assert.equal(r2.status, 409);
  const bad = await api('POST', '/api/auth/login', { body: { email: body.email, password: 'wrong' } });
  assert.equal(bad.status, 401);
  const me = await api('GET', '/api/auth/me', { token: await login(body.email, body.password) });
  assert.equal(me.data.user.email, body.email);
});

test('каталог з фільтрами за кількістю гостей і типом', async () => {
  const all = await api('GET', '/api/rooms');
  assert.equal(all.status, 200);
  assert.equal(all.data.total, 16);
  const family = await api('GET', '/api/rooms?guests=4&type=family');
  assert.ok(family.data.rooms.every((r) => r.capacity >= 4 && r.type === 'family'));
});

test('повний сценарій бронювання з перевіркою конфлікту дат', async () => {
  const token = await login('user@hotel.ua', 'user123');
  const room = (await api('GET', '/api/rooms?type=standard')).data.rooms.find((r) => r.number === '103');
  const checkIn = addDays(t, 200);
  const checkOut = addDays(t, 203);

  const quote = await api('GET', `/api/rooms/${room.id}/quote?checkIn=${checkIn}&checkOut=${checkOut}`);
  assert.equal(quote.data.available, true);
  assert.equal(quote.data.nights, 3);
  assert.equal(quote.data.nightly.length, 3);
  assert.equal(quote.data.total, quote.data.nightly.reduce((s, n) => s + n.price, 0));

  const created = await api('POST', '/api/bookings', { token, body: { roomId: room.id, checkIn, checkOut, guests: 1 } });
  assert.equal(created.status, 201);
  assert.equal(created.data.booking.status, 'pending');

  const conflict = await api('POST', '/api/bookings', {
    token,
    body: { roomId: room.id, checkIn: addDays(t, 202), checkOut: addDays(t, 205), guests: 1 },
  });
  assert.equal(conflict.status, 409);

  const search = await api('GET', `/api/rooms?checkIn=${checkIn}&checkOut=${checkOut}`);
  assert.ok(!search.data.rooms.some((r) => r.id === room.id), 'зайнятий номер не повинен бути в пошуку');

  const cancel = await api('PATCH', `/api/bookings/${created.data.booking.id}/cancel`, { token });
  assert.equal(cancel.data.booking.status, 'cancelled');
  const again = await api('GET', `/api/rooms/${room.id}/quote?checkIn=${checkIn}&checkOut=${checkOut}`);
  assert.equal(again.data.available, true);
});

test('бронювання без авторизації та з перевищенням місткості відхиляється', async () => {
  const room = (await api('GET', '/api/rooms')).data.rooms[0];
  const body = { roomId: room.id, checkIn: addDays(t, 220), checkOut: addDays(t, 221), guests: 1 };
  assert.equal((await api('POST', '/api/bookings', { body })).status, 401);
  const token = await login('user@hotel.ua', 'user123');
  const tooMany = await api('POST', '/api/bookings', { token, body: { ...body, guests: room.capacity + 1 } });
  assert.equal(tooMany.status, 400);
});

test('адмінпанель доступна лише адміністратору', async () => {
  const userToken = await login('user@hotel.ua', 'user123');
  assert.equal((await api('GET', '/api/admin/stats', { token: userToken })).status, 403);
  const adminToken = await login('admin@hotel.ua', 'admin123');
  const stats = await api('GET', '/api/admin/stats', { token: adminToken });
  assert.equal(stats.status, 200);
  assert.ok(stats.data.rooms >= 16);
  assert.equal(stats.data.monthly.length, 6);
  assert.equal(stats.data.byType.length, 4);
});

test('адміністратор створює, редагує і видаляє номер', async () => {
  const token = await login('admin@hotel.ua', 'admin123');
  const created = await api('POST', '/api/admin/rooms', {
    token,
    body: { number: '999', title: 'Тестовий', type: 'standard', pricePerNight: 1000, capacity: 2, amenities: 'Wi-Fi, Душ' },
  });
  assert.equal(created.status, 201);
  assert.deepEqual(created.data.room.amenities, ['Wi-Fi', 'Душ']);
  const updated = await api('PUT', `/api/admin/rooms/${created.data.room.id}`, { token, body: { pricePerNight: 1100 } });
  assert.equal(updated.data.room.pricePerNight, 1100);
  const dup = await api('POST', '/api/admin/rooms', {
    token,
    body: { number: '999', title: 'Дубль', type: 'standard', pricePerNight: 1, capacity: 1 },
  });
  assert.equal(dup.status, 409);
  assert.equal((await api('DELETE', `/api/admin/rooms/${created.data.room.id}`, { token })).status, 204);
});

test('адміністратор підтверджує бронювання', async () => {
  const token = await login('admin@hotel.ua', 'admin123');
  const pending = (await api('GET', '/api/admin/bookings?status=pending', { token })).data.bookings[0];
  const res = await api('PATCH', `/api/admin/bookings/${pending.id}`, { token, body: { status: 'confirmed' } });
  assert.equal(res.data.booking.status, 'confirmed');
});

test('NoSQL-ін’єкція в ідентифікаторі номера не проходить', async () => {
  const token = await login('user@hotel.ua', 'user123');
  const res = await api('POST', '/api/bookings', {
    token,
    body: { roomId: { $ne: null }, checkIn: addDays(t, 230), checkOut: addDays(t, 231), guests: 1 },
  });
  assert.equal(res.status, 404);
});

test('паралельні бронювання тих самих дат: успішне лише одне', async () => {
  const token = await login('andriy@hotel.ua', 'user123');
  const room = (await api('GET', '/api/rooms')).data.rooms.find((r) => r.number === '104');
  const body = { roomId: room.id, checkIn: addDays(t, 240), checkOut: addDays(t, 242), guests: 1 };
  const results = await Promise.all([1, 2, 3].map(() => api('POST', '/api/bookings', { token, body })));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
});

test('відгук можна залишити лише після проживання', async () => {
  const reg = await api('POST', '/api/auth/register', { body: { name: 'Новий', email: 'new-guest@example.com', password: 'secret1' } });
  const token = reg.data.token;
  const rooms = (await api('GET', '/api/rooms')).data.rooms;
  const notStayed = rooms.find((r) => r.number === '501');
  const res = await api('POST', `/api/rooms/${notStayed.id}/reviews`, { token, body: { rating: 5, text: 'x' } });
  assert.equal(res.status, 403);
});

test('форма контактів: валідація, збереження і перегляд адміністратором', async () => {
  const bad = await api('POST', '/api/messages', { body: { name: 'A', email: 'not-email', text: 'Привіт, питання' } });
  assert.equal(bad.status, 400);
  const ok = await api('POST', '/api/messages', { body: { name: 'Тест', email: 'q@example.com', text: 'Чи є парковка?' } });
  assert.equal(ok.status, 201);
  const token = await login('admin@hotel.ua', 'admin123');
  const list = await api('GET', '/api/admin/messages', { token });
  const msg = list.data.messages.find((m) => m.email === 'q@example.com');
  assert.equal(msg.status, 'new');
  const upd = await api('PATCH', `/api/admin/messages/${msg.id}`, { token, body: { status: 'answered' } });
  assert.equal(upd.data.message.status, 'answered');
  const userToken = await login('user@hotel.ua', 'user123');
  assert.equal((await api('GET', '/api/admin/messages', { token: userToken })).status, 403);
});

test('публічні відгуки і зведення готелю', async () => {
  const latest = await api('GET', '/api/rooms/reviews/latest?limit=3');
  assert.ok(latest.data.reviews.length <= 3);
  assert.ok(latest.data.reviews.every((r) => r.rating >= 4 && r.userName));
  const summary = await api('GET', '/api/rooms/summary/public');
  assert.equal(summary.data.rooms, 16);
  assert.ok(summary.data.rating >= 3);
});

test('промокод і додаткові послуги при бронюванні', async () => {
  const token = await login('maria@hotel.ua', 'user123');
  const room = (await api('GET', '/api/rooms')).data.rooms.find((r) => r.number === '105');
  const checkIn = addDays(t, 260);
  const checkOut = addDays(t, 264);
  const bad = await api('GET', `/api/rooms/${room.id}/quote?checkIn=${checkIn}&checkOut=${checkOut}&promo=NOPE`);
  assert.equal(bad.status, 400);
  const expired = await api('GET', `/api/rooms/${room.id}/quote?checkIn=${checkIn}&checkOut=${checkOut}&promo=BLACKFRIDAY`);
  assert.match(expired.data.error, /минув/);
  assert.equal(expired.status, 400);
  const q = await api('GET', `/api/rooms/${room.id}/quote?checkIn=${checkIn}&checkOut=${checkOut}&guests=2&promo=welcome10&extras=breakfast,parking`);
  assert.equal(q.status, 200);
  assert.equal(q.data.promo.code, 'WELCOME10');
  assert.equal(q.data.extras.find((e) => e.key === 'breakfast').amount, 250 * 2 * 4);
  const created = await api('POST', '/api/bookings', {
    token,
    body: { roomId: room.id, checkIn, checkOut, guests: 2, promo: 'WELCOME10', extras: ['breakfast', 'parking'] },
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.booking.totalPrice, q.data.total);
  assert.match(created.data.booking.code, /^KZ-\d{6}-[A-Z0-9]{4}$/);
});

test('фільтри каталогу і пагінація', async () => {
  const all = (await api('GET', '/api/rooms')).data;
  const page1 = (await api('GET', '/api/rooms?limit=5&page=1')).data;
  const page4 = (await api('GET', '/api/rooms?limit=5&page=4')).data;
  assert.equal(page1.rooms.length, 5);
  assert.equal(page1.pages, Math.ceil(all.total / 5));
  assert.equal(page4.rooms.length, all.total - 15);
  const withJacuzzi = (await api('GET', '/api/rooms?amenities=' + encodeURIComponent('Джакузі,Сніданок'))).data;
  assert.ok(withJacuzzi.total > 0);
  assert.ok(withJacuzzi.rooms.every((r) => r.amenities.includes('Джакузі') && r.amenities.includes('Сніданок')));
  const multiType = (await api('GET', '/api/rooms?type=suite,family')).data;
  assert.ok(multiType.rooms.every((r) => ['suite', 'family'].includes(r.type)));
  const top = (await api('GET', '/api/rooms?minRating=4.5')).data;
  assert.ok(top.rooms.every((r) => r.rating >= 4.5));
  const meta = (await api('GET', '/api/rooms/meta/filters')).data;
  assert.ok(meta.amenities.length > 10);
  assert.ok(meta.maxPrice > meta.minPrice);
});

test('обрані номери користувача', async () => {
  const token = await login('ivan@hotel.ua', 'user123');
  const room = (await api('GET', '/api/rooms')).data.rooms[0];
  const add = await api('POST', `/api/auth/me/favorites/${room.id}`, { token });
  assert.deepEqual(add.data.favorites, [room.id]);
  const list = await api('GET', '/api/auth/me/favorites', { token });
  assert.equal(list.data.rooms[0].id, room.id);
  const del = await api('DELETE', `/api/auth/me/favorites/${room.id}`, { token });
  assert.deepEqual(del.data.favorites, []);
});

test('адміністратор керує промокодами', async () => {
  const token = await login('admin@hotel.ua', 'admin123');
  const created = await api('POST', '/api/admin/promos', { token, body: { code: 'test-20', percent: 20, minNights: 2 } });
  assert.equal(created.status, 201);
  assert.equal(created.data.promo.code, 'TEST-20');
  assert.equal((await api('POST', '/api/admin/promos', { token, body: { code: 'TEST-20', percent: 5 } })).status, 409);
  assert.equal((await api('POST', '/api/admin/promos', { token, body: { code: 'X', percent: 90 } })).status, 400);
  const off = await api('PUT', `/api/admin/promos/${created.data.promo.id}`, { token, body: { active: false } });
  assert.equal(off.data.promo.active, false);
  const room = (await api('GET', '/api/rooms')).data.rooms[0];
  const q = await api('GET', `/api/rooms/${room.id}/quote?checkIn=${addDays(t, 300)}&checkOut=${addDays(t, 303)}&promo=TEST-20`);
  assert.equal(q.status, 400);
  assert.equal((await api('DELETE', `/api/admin/promos/${created.data.promo.id}`, { token })).status, 204);
});

test('календар цін і зайнятості номера', async () => {
  const room = (await api('GET', '/api/rooms')).data.rooms[0];
  const cal = await api('GET', `/api/rooms/${room.id}/calendar?days=30`);
  assert.equal(cal.data.days.length, 30);
  assert.ok(cal.data.days.every((d) => d.price > 0 && typeof d.busy === 'boolean'));
});

test('перевірка промокоду без вибору дат', async () => {
  const ok = await api('GET', '/api/rooms/meta/promo?code=welcome10');
  assert.equal(ok.status, 200);
  assert.equal(ok.data.promo.code, 'WELCOME10');
  assert.equal(ok.data.promo.percent, 10);
  const missing = await api('GET', '/api/rooms/meta/promo?code=NOSUCHCODE');
  assert.equal(missing.status, 400);
  assert.match(missing.data.error, /не знайдено/);
  const cyrillic = await api('GET', `/api/rooms/meta/promo?code=${encodeURIComponent('АФВІАВФІА')}`);
  assert.equal(cyrillic.status, 400);
  assert.match(cyrillic.data.error, /латинських/);
  const expired = await api('GET', '/api/rooms/meta/promo?code=BLACKFRIDAY');
  assert.equal(expired.status, 400);
  const short = await api('GET', '/api/rooms/meta/promo?code=WINTER15&nights=2');
  assert.equal(short.status, 400);
  assert.match(short.data.error, /від 3 ночей/);
});

test('нове бронювання першим у списку адміністратора; дати створення не в майбутньому', async () => {
  const token = await login('natalia@hotel.ua', 'user123');
  const admin = await login('admin@hotel.ua', 'admin123');
  const room = (await api('GET', '/api/rooms')).data.rooms.find((r) => r.number === '104');
  const created = await api('POST', '/api/bookings', { token, body: { roomId: room.id, checkIn: addDays(t, 300), checkOut: addDays(t, 302), guests: 1 } });
  assert.equal(created.status, 201);
  const list = (await api('GET', '/api/admin/bookings', { token: admin })).data.bookings;
  assert.equal(list[0].id, created.data.booking.id);
  const now = new Date().toISOString();
  assert.ok(list.every((b) => b.createdAt <= now), 'жодне бронювання не створене в майбутньому');
});

test('бронювання за телефонним дзвінком: адміністратор оформлює для гостя', async () => {
  const admin = await login('admin@hotel.ua', 'admin123');
  const room = (await api('GET', '/api/rooms')).data.rooms.find((r) => r.number === '301');
  const stay = { roomId: room.id, checkIn: addDays(t, 320), checkOut: addDays(t, 323), guests: 2 };
  // Адміністратор не може бронювати «на себе» через клієнтський маршрут.
  const self = await api('POST', '/api/bookings', { token: admin, body: stay });
  assert.equal(self.status, 403);
  const badPhone = await api('POST', '/api/admin/bookings', { token: admin, body: { ...stay, guest: { name: 'Гість', phone: 'abc' } } });
  assert.equal(badPhone.status, 400);
  const phone = await api('POST', '/api/admin/bookings', {
    token: admin,
    body: { ...stay, extras: ['parking'], guest: { name: 'Остап Вишня', phone: '+380 67 000 11 22' } },
  });
  assert.equal(phone.status, 201);
  assert.equal(phone.data.booking.status, 'confirmed');
  assert.equal(phone.data.booking.source, 'phone');
  assert.equal(phone.data.booking.userId, null);
  const list = (await api('GET', '/api/admin/bookings?q=Вишня', { token: admin })).data.bookings;
  assert.equal(list.length, 1);
  assert.equal(list[0].user.name, 'Остап Вишня');
  // Ті самі дати вже зайняті.
  const conflict = await api('POST', '/api/admin/bookings', { token: admin, body: { ...stay, guest: { name: 'Інший', phone: '+380670001133' } } });
  assert.equal(conflict.status, 409);
  // Якщо email гостя належить клієнту, бронювання з’являється в його кабінеті.
  const forClient = await api('POST', '/api/admin/bookings', {
    token: admin,
    body: { ...stay, checkIn: addDays(t, 330), checkOut: addDays(t, 331), guests: 1, guest: { name: 'Софія Лисенко', phone: '+380 66 777 88 99', email: 'SOFIA@hotel.ua' } },
  });
  assert.equal(forClient.status, 201);
  const sofia = await login('sofia@hotel.ua', 'user123');
  const mine = (await api('GET', '/api/bookings/my', { token: sofia })).data.bookings;
  assert.ok(mine.some((b) => b.id === forClient.data.booking.id));
});
