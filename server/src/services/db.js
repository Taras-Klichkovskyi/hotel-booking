// Шар доступу до даних (репозиторій). Конкретне сховище обирається за змінною середовища:
//   MONGODB_URI задано  → MongoDB (хмарний кластер MongoDB Atlas або локальний сервер);
//   інакше               → локальні JSON-файли в DATA_DIR.
// Маршрути працюють лише з цим інтерфейсом і не залежать від типу сховища.
import crypto from 'node:crypto';
import { DATA_DIR, MONGODB_URI, MONGODB_DB } from '../config.js';
import { createFileStore } from './stores/fileStore.js';
import { createMongoStore } from './stores/mongoStore.js';

export const COLLECTIONS = ['users', 'rooms', 'bookings', 'reviews', 'messages', 'promos', 'meta'];

let store = null;

function current() {
  if (!store) throw new Error('Сховище не ініціалізовано: викличте db.connect()');
  return store;
}

function check(name) {
  if (!COLLECTIONS.includes(name)) throw new Error(`Unknown collection: ${name}`);
}

export const db = {
  async connect({ mongoUri = MONGODB_URI, mongoDb = MONGODB_DB, dataDir = DATA_DIR } = {}) {
    if (store) return store;
    const next = mongoUri ? createMongoStore(mongoUri, mongoDb) : createFileStore(dataDir, COLLECTIONS);
    await next.connect();
    store = next;
    return store;
  },
  async close() {
    if (store) await store.close();
    store = null;
  },
  get kind() {
    return current().kind;
  },
  get description() {
    return current().description;
  },
  async all(name) {
    check(name);
    return current().find(name, {});
  },
  async find(name, filter = {}) {
    check(name);
    return current().find(name, filter);
  },
  async findOne(name, filter) {
    check(name);
    return current().findOne(name, filter);
  },
  async findById(name, id) {
    check(name);
    if (typeof id !== 'string') return null;
    return current().findOne(name, { id });
  },
  async insert(name, doc) {
    check(name);
    const now = new Date().toISOString();
    return current().insert(name, { id: crypto.randomUUID(), createdAt: now, updatedAt: now, ...doc });
  },
  async update(name, id, patch) {
    check(name);
    const { id: _ignored, ...rest } = patch;
    return current().update(name, id, { ...rest, updatedAt: new Date().toISOString() });
  },
  async remove(name, id) {
    check(name);
    return current().remove(name, id);
  },
  async replaceAll(name, docs) {
    check(name);
    return current().replaceAll(name, docs);
  },
  async isEmpty() {
    for (const name of COLLECTIONS) {
      if ((await current().count(name)) > 0) return false;
    }
    return true;
  },
};
