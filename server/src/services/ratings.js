// Рейтинг номерів: середня оцінка і кількість відгуків (один запит до колекції відгуків).
import { db } from './db.js';

export async function ratingsMap() {
  const map = new Map();
  for (const r of await db.all('reviews')) {
    const m = map.get(r.roomId) || { sum: 0, count: 0 };
    m.sum += r.rating;
    m.count += 1;
    map.set(r.roomId, m);
  }
  return map;
}

export function withRating(room, map) {
  const m = map.get(room.id);
  return { ...room, rating: m ? Math.round((m.sum / m.count) * 10) / 10 : null, reviewsCount: m ? m.count : 0 };
}
