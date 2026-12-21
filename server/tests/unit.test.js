import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidDate, nightsBetween, rangesOverlap, addDays, todayStr } from '../src/utils/dates.js';
import { validateStay } from '../src/services/booking.js';
import { quoteStay, nightPrice, seasonFor, longStayRate } from '../src/services/pricing.js';

test('isValidDate розпізнає коректні та некоректні дати', () => {
  assert.equal(isValidDate('2026-02-28'), true);
  assert.equal(isValidDate('2026-02-30'), false);
  assert.equal(isValidDate('28.02.2026'), false);
  assert.equal(isValidDate(undefined), false);
});

test('nightsBetween рахує кількість ночей', () => {
  assert.equal(nightsBetween('2026-03-01', '2026-03-04'), 3);
  assert.equal(nightsBetween('2026-12-31', '2027-01-01'), 1);
});

test('rangesOverlap: день виїзду може бути днем заїзду', () => {
  assert.equal(rangesOverlap('2026-03-01', '2026-03-05', '2026-03-05', '2026-03-07'), false);
  assert.equal(rangesOverlap('2026-03-01', '2026-03-05', '2026-03-04', '2026-03-07'), true);
  assert.equal(rangesOverlap('2026-03-02', '2026-03-03', '2026-03-01', '2026-03-07'), true);
});

test('validateStay відхиляє некоректні періоди', () => {
  const t = todayStr();
  assert.equal(validateStay(addDays(t, 1), addDays(t, 3)), 2);
  assert.throws(() => validateStay(addDays(t, -1), addDays(t, 2)), /минулому/);
  assert.throws(() => validateStay(addDays(t, 3), addDays(t, 3)), /пізніше/);
  assert.throws(() => validateStay(addDays(t, 1), addDays(t, 40)), /Максимальна/);
});

test('ціна ночі: сезон і вихідні', () => {
  // 2027-03-10 — середа, низький сезон (×0.9)
  assert.equal(nightPrice(1000, '2027-03-10').price, 900);
  // 2027-04-09 — п’ятниця, звичайний сезон, вихідні (×1.1)
  assert.equal(nightPrice(1000, '2027-04-09').price, 1100);
  // 2027-07-10 — субота, літо (×1.15 × 1.1)
  assert.equal(nightPrice(1000, '2027-07-10').price, 1265);
  assert.equal(seasonFor('2026-12-31').name, 'Новорічні свята');
});

test('знижка за тривале проживання', () => {
  assert.equal(longStayRate(3), 0);
  assert.equal(longStayRate(7), 0.1);
  assert.equal(longStayRate(14), 0.15);
});

test('quoteStay: знижки, промокод і додаткові послуги', () => {
  const room = { pricePerNight: 1000, amenities: ['Сніданок'] };
  // 2027-04-12 (пн) … 2027-04-19 (пн): 7 ночей, з них пт і сб дорожчі
  const q = quoteStay(room, '2027-04-12', '2027-04-19', {
    guests: 2,
    extras: ['breakfast', 'parking', 'transfer', 'unknown'],
    promo: { code: 'TEST', percent: 10 },
  });
  assert.equal(q.nights, 7);
  assert.equal(q.base, 7200);
  assert.equal(q.discount, 720);
  assert.equal(q.promoDiscount, 648);
  const breakfast = q.extras.find((e) => e.key === 'breakfast');
  assert.equal(breakfast.included, true);
  assert.equal(breakfast.amount, 0);
  assert.equal(q.extras.length, 3);
  assert.equal(q.extrasTotal, 7 * 200 + 600);
  assert.equal(q.total, 7200 - 720 - 648 + 2000);
});

test('демо-дані не містять перетинів бронювань одного номера', async () => {
  const fs = await import('node:fs/promises');
  const os = await import('node:os');
  const path = await import('node:path');
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'seed-test-'));
  const { db } = await import('../src/services/db.js');
  const { seed, needsSeed, SEED_VERSION } = await import('../src/seed.js');
  await db.connect({ mongoUri: '', dataDir: tmp });
  assert.equal(await needsSeed(), true);
  await seed({ log: false });
  assert.equal(await needsSeed(), false);
  assert.equal((await db.findById('meta', 'seed')).version, SEED_VERSION);
  const active = await db.find('bookings', { status: { $in: ['pending', 'confirmed', 'completed'] } });
  // Збережена вартість має збігатися з розрахунком механізму ціноутворення.
  const rooms = await db.all('rooms');
  for (const b of active.slice(0, 50)) {
    const room = rooms.find((r) => r.id === b.roomId);
    const q = quoteStay(room, b.checkIn, b.checkOut, {
      guests: b.guests,
      extras: b.extras.map((e) => e.key),
      promo: b.promoCode ? { code: b.promoCode, percent: (await db.findOne('promos', { code: b.promoCode })).percent } : null,
    });
    assert.equal(b.totalPrice, q.total);
    assert.ok(b.guests <= room.capacity);
    assert.ok(b.createdAt.slice(0, 10) < b.checkIn, 'бронювання створене до заїзду');
  }
  const users = new Map((await db.all('users')).map((u) => [u.id, u]));
  for (const b of await db.all('bookings')) {
    assert.ok(users.get(b.userId).createdAt < b.createdAt, 'клієнт зареєстрований раніше за бронювання');
  }
  const olenaId = [...users.values()].find((u) => u.email === 'user@hotel.ua').id;
  const olenaCount = (await db.all('bookings')).filter((b) => b.userId === olenaId).length;
  assert.ok(olenaCount >= 3 && olenaCount <= 20, `у демо-клієнтки реалістична кількість бронювань (${olenaCount})`);
  const codes = new Set((await db.all('bookings')).map((b) => b.code));
  assert.equal(codes.size, (await db.all('bookings')).length, 'коди бронювань унікальні');
  for (const a of active) {
    for (const b of active) {
      if (a.id !== b.id && a.roomId === b.roomId) {
        assert.ok(!rangesOverlap(a.checkIn, a.checkOut, b.checkIn, b.checkOut), `перетин ${a.checkIn} / ${b.checkIn}`);
      }
    }
  }
  await db.close();
  await fs.rm(tmp, { recursive: true, force: true });
});

test('скасування можливе до 12:00 (Київ) дня заїзду', async () => {
  const { canCancel, hotelNow } = await import('../src/services/booking.js');
  // 21.12.2026 09:30 UTC = 11:30 за Києвом (UTC+2), 10:30 UTC = 12:30
  assert.deepEqual(hotelNow(new Date('2026-12-21T09:30:00Z')), { date: '2026-12-21', hour: 11 });
  assert.deepEqual(hotelNow(new Date('2026-12-21T22:30:00Z')), { date: '2026-12-22', hour: 0 });
  const b = { status: 'confirmed', checkIn: '2026-12-21' };
  assert.equal(canCancel(b, new Date('2026-12-21T09:30:00Z')), true);
  assert.equal(canCancel(b, new Date('2026-12-21T10:30:00Z')), false);
  assert.equal(canCancel(b, new Date('2026-12-20T20:00:00Z')), true);
  assert.equal(canCancel({ ...b, checkIn: '2026-12-20' }, new Date('2026-12-21T05:00:00Z')), false);
  assert.equal(canCancel({ ...b, status: 'completed', checkIn: '2027-01-10' }, new Date('2026-12-21T05:00:00Z')), false);
  // влітку Київ UTC+3: 08:59 UTC = 11:59
  assert.equal(canCancel({ ...b, checkIn: '2027-07-01' }, new Date('2027-07-01T08:59:00Z')), true);
  assert.equal(canCancel({ ...b, checkIn: '2027-07-01' }, new Date('2027-07-01T09:01:00Z')), false);
});
