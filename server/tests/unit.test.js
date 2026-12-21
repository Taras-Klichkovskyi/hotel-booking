import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidDate, nightsBetween, rangesOverlap, addDays, todayStr } from '../src/utils/dates.js';
import { validateStay, calcPrice } from '../src/services/booking.js';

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

test('calcPrice дає знижку 10% від 7 ночей', () => {
  assert.deepEqual(calcPrice(1000, 3), { base: 3000, discount: 0, total: 3000 });
  assert.deepEqual(calcPrice(1000, 7), { base: 7000, discount: 700, total: 6300 });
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
