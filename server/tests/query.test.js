import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matches } from '../src/services/stores/query.js';

test('matches: рівність і оператори порівняння', () => {
  const b = { roomId: 'r1', status: 'pending', checkIn: '2026-03-01', checkOut: '2026-03-05' };
  assert.equal(matches(b, { roomId: 'r1' }), true);
  assert.equal(matches(b, { roomId: 'r2' }), false);
  assert.equal(matches(b, { status: { $in: ['pending', 'confirmed'] } }), true);
  assert.equal(matches(b, { checkIn: { $lt: '2026-03-05' }, checkOut: { $gt: '2026-03-04' } }), true);
  assert.equal(matches(b, { checkIn: { $lt: '2026-03-01' } }), false);
  assert.equal(matches(b, { active: { $ne: false } }), true);
});

test('matches: $or', () => {
  const b = { status: 'confirmed', checkOut: '2026-01-01' };
  const f = { $or: [{ status: 'completed' }, { status: 'confirmed', checkOut: { $lte: '2026-02-01' } }] };
  assert.equal(matches(b, f), true);
  assert.equal(matches({ ...b, checkOut: '2026-05-01' }, f), false);
});
