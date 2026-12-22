import { createApp } from './app.js';
import { PORT } from './config.js';
import { db } from './services/db.js';
import { seed, needsSeed, ensureAdminPassword, fixFutureCreatedAt } from './seed.js';

try {
  await db.connect();
} catch (err) {
  console.error('Не вдалося підключитися до сховища даних:', err.message);
  process.exit(1);
}
console.log(`Сховище даних: ${db.description}`);

if (await needsSeed()) {
  console.log('База порожня або демо-дані застаріли — заповнюю демонстраційними даними...');
  await seed();
}
await fixFutureCreatedAt();
await ensureAdminPassword();

const server = createApp().listen(PORT, () => {
  console.log(`Сервер запущено: http://localhost:${PORT}`);
});

const shutdown = async () => {
  server.close();
  await db.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
