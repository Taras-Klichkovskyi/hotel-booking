import { createApp } from './app.js';
import { PORT } from './config.js';
import { db } from './services/db.js';
import { seed } from './seed.js';

try {
  await db.connect();
} catch (err) {
  console.error('Не вдалося підключитися до сховища даних:', err.message);
  process.exit(1);
}
console.log(`Сховище даних: ${db.description}`);

if (await db.isEmpty()) {
  console.log('База порожня — заповнюю демонстраційними даними...');
  await seed();
}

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
