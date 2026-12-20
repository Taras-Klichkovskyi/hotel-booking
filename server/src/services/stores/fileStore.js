// Файлове сховище: кожна колекція — окремий JSON-файл у DATA_DIR.
// Запис атомарний (тимчасовий файл + rename) і послідовний (черга записів).
import fs from 'node:fs/promises';
import path from 'node:path';
import { matches } from './query.js';

export function createFileStore(dataDir, collections) {
  const cache = new Map();
  let writeQueue = Promise.resolve();
  const fileOf = (name) => path.join(dataDir, `${name}.json`);

  async function load(name) {
    if (!collections.includes(name)) throw new Error(`Unknown collection: ${name}`);
    if (cache.has(name)) return cache.get(name);
    let items = [];
    try {
      items = JSON.parse(await fs.readFile(fileOf(name), 'utf8'));
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
    cache.set(name, items);
    return items;
  }

  function persist(name) {
    const data = JSON.stringify(cache.get(name), null, 2);
    writeQueue = writeQueue.then(async () => {
      await fs.mkdir(dataDir, { recursive: true });
      const tmp = `${fileOf(name)}.${process.pid}.tmp`;
      await fs.writeFile(tmp, data, 'utf8');
      await fs.rename(tmp, fileOf(name));
    });
    return writeQueue;
  }

  return {
    kind: 'file',
    description: `JSON-файли (${dataDir})`,
    async connect() {},
    async close() {},
    async find(name, filter) {
      return (await load(name)).filter((d) => matches(d, filter)).map((d) => ({ ...d }));
    },
    async findOne(name, filter) {
      const d = (await load(name)).find((x) => matches(x, filter));
      return d ? { ...d } : null;
    },
    async insert(name, record) {
      (await load(name)).push(record);
      await persist(name);
      return { ...record };
    },
    async update(name, id, patch) {
      const items = await load(name);
      const idx = items.findIndex((x) => x.id === id);
      if (idx === -1) return null;
      items[idx] = { ...items[idx], ...patch };
      await persist(name);
      return { ...items[idx] };
    },
    async remove(name, id) {
      const items = await load(name);
      const idx = items.findIndex((x) => x.id === id);
      if (idx === -1) return false;
      items.splice(idx, 1);
      await persist(name);
      return true;
    },
    async replaceAll(name, docs) {
      cache.set(name, docs.map((d) => ({ ...d })));
      await persist(name);
    },
    async count(name) {
      return (await load(name)).length;
    },
  };
}
