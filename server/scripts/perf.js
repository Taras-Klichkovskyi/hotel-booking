// Навантажувальний тест (нефункціональне тестування продуктивності).
// Використання: npm run perf [-- http://localhost:3001] (сервер має бути запущений).
// Для кожного сценарію надсилає REQUESTS запитів пачками по CONCURRENCY і рахує середній час,
// медіану, 95-й перцентиль і пропускну здатність (запитів за секунду).
const BASE = process.argv[2] || process.env.PERF_URL || 'http://localhost:3001';
const REQUESTS = Number(process.env.PERF_REQUESTS || 200);
const CONCURRENCY = Number(process.env.PERF_CONCURRENCY || 20);

const day = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

async function timed(url) {
  const t0 = performance.now();
  const res = await fetch(url);
  await res.arrayBuffer();
  return { ms: performance.now() - t0, ok: res.ok };
}

async function run(name, makeUrl) {
  const times = [];
  let errors = 0;
  const started = performance.now();
  for (let i = 0; i < REQUESTS; i += CONCURRENCY) {
    const batch = Array.from({ length: Math.min(CONCURRENCY, REQUESTS - i) }, (_, k) => timed(makeUrl(i + k)));
    for (const r of await Promise.all(batch)) {
      times.push(r.ms);
      if (!r.ok) errors++;
    }
  }
  const total = (performance.now() - started) / 1000;
  times.sort((a, b) => a - b);
  const q = (p) => times[Math.min(times.length - 1, Math.floor(p * times.length))];
  return {
    Сценарій: name,
    Запитів: times.length,
    'Середнє, мс': +(times.reduce((s, x) => s + x, 0) / times.length).toFixed(1),
    'Медіана, мс': +q(0.5).toFixed(1),
    'p95, мс': +q(0.95).toFixed(1),
    'Запитів/с': Math.round(times.length / total),
    Помилок: errors,
  };
}

const rooms = (await (await fetch(`${BASE}/api/rooms`)).json()).rooms;
if (!rooms?.length) throw new Error(`Сервер ${BASE} не повернув номерів`);
const room = rooms.find((r) => r.capacity >= 2) || rooms[0];

console.log(`Навантажувальний тест ${BASE}: ${REQUESTS} запитів на сценарій, ${CONCURRENCY} одночасних\n`);
const results = [];
results.push(await run('Головна сторінка (index.html)', () => `${BASE}/`));
results.push(await run('Каталог без фільтрів', () => `${BASE}/api/rooms`));
results.push(await run('Каталог: дати + фільтри + пагінація', (i) =>
  `${BASE}/api/rooms?checkIn=${day(10 + (i % 30))}&checkOut=${day(13 + (i % 30))}&guests=2&type=deluxe,suite&minRating=4&limit=9`));
results.push(await run('Розрахунок вартості (quote)', (i) =>
  `${BASE}/api/rooms/${room.id}/quote?checkIn=${day(20 + (i % 40))}&checkOut=${day(27 + (i % 40))}&guests=2&extras=breakfast,parking`));
results.push(await run('Календар цін на 2 місяці', () => `${BASE}/api/rooms/${room.id}/calendar?days=62`));
console.table(results);
