// Сховище в MongoDB (наприклад, хмарний кластер MongoDB Atlas).
// Документи мають власний рядковий ідентифікатор `id` (UUID); службове поле `_id` назовні не віддається.
import { MongoClient } from 'mongodb';

const NO_ID = { projection: { _id: 0 } };

export function createMongoStore(uri, dbName) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  let database;
  const col = (name) => database.collection(name);

  return {
    kind: 'mongodb',
    get description() {
      return `MongoDB (база «${database?.databaseName || dbName || '?'}»)`;
    },
    async connect() {
      await client.connect();
      database = client.db(dbName || undefined);
      // Індекси: унікальність email і номера кімнати, швидкий пошук бронювань.
      await Promise.all([
        col('users').createIndex({ id: 1 }, { unique: true }),
        col('users').createIndex({ email: 1 }, { unique: true }),
        col('rooms').createIndex({ id: 1 }, { unique: true }),
        col('rooms').createIndex({ number: 1 }, { unique: true }),
        col('bookings').createIndex({ id: 1 }, { unique: true }),
        col('bookings').createIndex({ roomId: 1, status: 1, checkIn: 1, checkOut: 1 }),
        col('bookings').createIndex({ userId: 1 }),
        col('reviews').createIndex({ id: 1 }, { unique: true }),
        col('reviews').createIndex({ roomId: 1, userId: 1 }, { unique: true }),
        col('messages').createIndex({ id: 1 }, { unique: true }),
        col('meta').createIndex({ id: 1 }, { unique: true }),
        col('promos').createIndex({ id: 1 }, { unique: true }),
        col('promos').createIndex({ code: 1 }, { unique: true }),
      ]);
    },
    async close() {
      await client.close();
    },
    async find(name, filter = {}) {
      return col(name).find(filter, NO_ID).toArray();
    },
    async findOne(name, filter = {}) {
      return col(name).findOne(filter, NO_ID);
    },
    async insert(name, record) {
      await col(name).insertOne({ ...record });
      return record;
    },
    async update(name, id, patch) {
      return col(name).findOneAndUpdate({ id }, { $set: patch }, { returnDocument: 'after', ...NO_ID });
    },
    async remove(name, id) {
      const r = await col(name).deleteOne({ id });
      return r.deletedCount === 1;
    },
    async replaceAll(name, docs) {
      await col(name).deleteMany({});
      if (docs.length) await col(name).insertMany(docs.map((d) => ({ ...d })));
    },
    async count(name) {
      return col(name).countDocuments();
    },
  };
}
