// Заповнення бази демонстраційними даними.
//   npm run seed           — примусово перезаписати всі дані;
//   під час запуску сервера — автоматично, якщо база порожня або версія демо-даних застаріла.
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { db } from './services/db.js';
import { todayStr, addDays } from './utils/dates.js';
import { ADMIN_EMAIL, ADMIN_PASSWORD } from './config.js';
import { quoteStay } from './services/pricing.js';

// Збільшуйте при зміні демо-даних: розгорнутий сайт перезаповнить базу один раз.
export const SEED_VERSION = 4;

const id = () => crypto.randomUUID();

// Детермінований генератор псевдовипадкових чисел (mulberry32), щоб демо-дані були однаковими.
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const img = (name) => `/images/rooms/${name}.jpg`;

// [номер, назва, тип, ціна, місткість, ліжка, площа, поверх, зручності, опис, фото[]]
const ROOMS = [
  ['101', 'Стандарт з видом на місто', 'standard', 1200, 2, '1 двоспальне ліжко', 18, 1,
    ['Wi-Fi', 'Кондиціонер', 'Smart TV', 'Душ', 'Фен', 'Чайник'],
    'Світлий номер з великим вікном на історичну частину міста. Зручне двоспальне ліжко, робочий стіл і все необхідне для короткої поїздки.',
    ['standard-1', 'standard-2']],
  ['102', 'Стандарт Twin', 'standard', 1250, 2, '2 односпальні ліжка', 19, 1,
    ['Wi-Fi', 'Кондиціонер', 'Smart TV', 'Душ', 'Фен', 'Чайник'],
    'Номер з двома окремими ліжками — ідеальний для колег у відрядженні або друзів, які подорожують разом.',
    ['twin-1', 'standard-1']],
  ['103', 'Економ для одного', 'standard', 850, 1, '1 односпальне ліжко', 12, 1,
    ['Wi-Fi', 'Душ', 'Чайник'],
    'Компактний і затишний номер для одного гостя за найнижчою ціною в готелі. Тиша, чистота і зручне ліжко.',
    ['single-1', 'cozy-1']],
  ['104', 'Стандарт з безбар’єрним доступом', 'standard', 1200, 2, '1 двоспальне ліжко', 24, 1,
    ['Wi-Fi', 'Кондиціонер', 'Безбар’єрний доступ', 'Душ без піддону', 'Поручні', 'Smart TV'],
    'Просторий номер на першому поверсі, облаштований для гостей з інвалідністю: широкі двері, душ без порогу, поручні та кнопка виклику персоналу.',
    ['standard-3', 'standard-2']],
  ['105', 'Стандарт з видом у двір', 'standard', 1100, 2, '1 двоспальне ліжко', 17, 1,
    ['Wi-Fi', 'Кондиціонер', 'Smart TV', 'Душ', 'Тихий номер'],
    'Тихий номер з вікнами в зелений внутрішній дворик — для тих, хто цінує спокійний сон.',
    ['standard-2', 'standard-3']],
  ['201', 'Покращений номер', 'deluxe', 1900, 2, '1 king-size ліжко', 26, 2,
    ['Wi-Fi', 'Кондиціонер', 'Міні-бар', 'Сейф', 'Ванна', 'Сніданок', 'Халати і капці'],
    'Номер підвищеного комфорту з ліжком king-size, ортопедичним матрацом і ванною. Сніданок «шведський стіл» включено.',
    ['deluxe-1', 'deluxe-2']],
  ['202', 'Делюкс з балконом', 'deluxe', 2200, 3, '1 king-size + диван', 30, 2,
    ['Wi-Fi', 'Кондиціонер', 'Балкон', 'Міні-бар', 'Кавомашина', 'Сніданок', 'Халати і капці'],
    'Просторий номер з власним балконом і видом на ратушу. Розкладний диван дозволяє розмістити третього гостя.',
    ['deluxe-6', 'deluxe-1']],
  ['203', 'Делюкс Twin', 'deluxe', 2000, 2, '2 односпальні ліжка', 27, 2,
    ['Wi-Fi', 'Кондиціонер', 'Міні-бар', 'Сейф', 'Сніданок', 'Робоча зона'],
    'Делюкс з двома окремими ліжками і зручною робочою зоною — гарний вибір для ділової поїздки вдвох.',
    ['deluxe-5', 'twin-1']],
  ['204', 'Делюкс «Романтик»', 'deluxe', 2400, 2, '1 king-size ліжко', 28, 2,
    ['Wi-Fi', 'Кондиціонер', 'Ванна на ніжках', 'Шампанське при заїзді', 'Сніданок у номер', 'Пізній виїзд'],
    'Номер для особливих подій: ванна на ніжках, свічки, пляшка ігристого при заїзді і сніданок у номер.',
    ['deluxe-4', 'deluxe-3']],
  ['301', 'Сімейний номер', 'family', 2600, 4, '1 двоспальне + 2 односпальні', 38, 3,
    ['Wi-Fi', 'Кондиціонер', 'Дитяче ліжечко', 'Холодильник', 'Сніданок', 'Дитячий набір'],
    'Номер для родини з дітьми: окрема зона для сну дітей, багато місця для речей, дитяче ліжечко на запит.',
    ['family-1', 'cozy-1']],
  ['302', 'Сімейні апартаменти', 'family', 3100, 5, '2 спальні', 45, 3,
    ['Wi-Fi', 'Кондиціонер', 'Кухня', 'Пральна машина', 'Сніданок', 'Дитяче ліжечко'],
    'Апартаменти з двома спальнями, кухнею і пральною машиною — зручно для тривалого проживання великою родиною.',
    ['family-3', 'family-1']],
  ['303', 'Сімейний з балконом', 'family', 2800, 4, '1 двоспальне + двоярусне ліжко', 40, 3,
    ['Wi-Fi', 'Кондиціонер', 'Балкон', 'Двоярусне ліжко', 'Ігрова зона', 'Сніданок'],
    'Улюблений номер дітей: двоярусне ліжко, ігровий куточок і балкон з видом на парк.',
    ['cozy-1', 'family-1']],
  ['401', 'Напівлюкс', 'suite', 3500, 2, '1 king-size ліжко', 42, 4,
    ['Wi-Fi', 'Кондиціонер', 'Вітальня', 'Джакузі', 'Міні-бар', 'Сніданок', 'Кавомашина'],
    'Напівлюкс з окремою вітальнею, джакузі та преміальною косметикою. Вечірній сервіс щодня.',
    ['suite-1', 'deluxe-3']],
  ['402', 'Люкс «Панорама»', 'suite', 4800, 3, '1 king-size + диван', 55, 4,
    ['Wi-Fi', 'Кондиціонер', 'Панорамні вікна', 'Джакузі', 'Кавомашина', 'Трансфер', 'Сніданок'],
    'Кутовий люкс з панорамними вікнами на старе місто. Трансфер з аеропорту або вокзалу включено.',
    ['suite-2', 'suite-3']],
  ['403', 'Бізнес-люкс', 'suite', 4200, 2, '1 king-size ліжко', 48, 4,
    ['Wi-Fi 1 Гбіт/с', 'Кабінет', 'Принтер', 'Кавомашина', 'Сніданок', 'Конференц-зала 2 год'],
    'Люкс для ділових гостей: окремий кабінет, швидкісний інтернет і дві години в конференц-залі безкоштовно.',
    ['suite-4', 'suite-3']],
  ['501', 'Президентський люкс', 'suite', 7500, 4, '2 спальні king-size', 90, 5,
    ['Wi-Fi', 'Кондиціонер', 'Тераса', 'Сауна', 'Кухня', 'Трансфер', 'Сніданок', 'Батлер'],
    'Найкращий номер готелю: дві спальні, тераса з видом на місто, власна сауна і персональний батлер.',
    ['suite-3', 'suite-2', 'suite-1']],
];

const CLIENTS = [
  ['Олена Коваленко', 'user@hotel.ua', '+380 67 123 45 67'],
  ['Андрій Мельник', 'andriy@hotel.ua', '+380 50 765 43 21'],
  ['Марія Шевченко', 'maria@hotel.ua', '+380 63 222 33 44'],
  ['Іван Бойко', 'ivan@hotel.ua', '+380 97 555 66 77'],
  ['Наталія Ткаченко', 'natalia@hotel.ua', '+380 68 111 22 33'],
  ['Дмитро Кравчук', 'dmytro@hotel.ua', '+380 93 444 55 66'],
  ['Софія Лисенко', 'sofia@hotel.ua', '+380 66 777 88 99'],
];

// Інші гості готелю (згенеровані акаунти з адресами в зарезервованому домені example.com).
// Прізвища обрано такі, що однаково звучать для жінок і чоловіків.
const FIRST_NAMES = [
  ['Оксана', 'oksana'], ['Тарас', 'taras'], ['Ірина', 'iryna'], ['Олег', 'oleh'], ['Юлія', 'yuliia'], ['Богдан', 'bohdan'],
  ['Катерина', 'kateryna'], ['Максим', 'maksym'], ['Анна', 'anna'], ['Роман', 'roman'], ['Вікторія', 'viktoriia'], ['Сергій', 'serhii'],
  ['Галина', 'halyna'], ['Василь', 'vasyl'], ['Христина', 'khrystyna'], ['Назар', 'nazar'], ['Ольга', 'olha'], ['Павло', 'pavlo'],
  ['Діана', 'diana'], ['Юрій', 'yurii'], ['Мар’яна', 'mariana'], ['Остап', 'ostap'], ['Людмила', 'liudmyla'], ['Віталій', 'vitalii'],
];
const LAST_NAMES = [
  ['Петренко', 'petrenko'], ['Бондаренко', 'bondarenko'], ['Савчук', 'savchuk'], ['Поліщук', 'polishchuk'], ['Марченко', 'marchenko'],
  ['Руденко', 'rudenko'], ['Гнатюк', 'hnatiuk'], ['Олійник', 'oliinyk'], ['Ковальчук', 'kovalchuk'], ['Литвиненко', 'lytvynenko'],
  ['Павленко', 'pavlenko'], ['Романюк', 'romaniuk'], ['Кузьменко', 'kuzmenko'], ['Дорошенко', 'doroshenko'], ['Федорук', 'fedoruk'],
  ['Гуменюк', 'humeniuk'], ['Яковенко', 'yakovenko'], ['Мисник', 'mysnyk'], ['Стасюк', 'stasiuk'], ['Тимошенко', 'tymoshenko'],
];
const GUESTS_COUNT = 48;

const REVIEW_TEXTS = {
  5: [
    'Все чудово! Чисто, тихо, персонал дуже привітний. Обов’язково повернемось.',
    'Найкращий готель, у якому ми зупинялись у Львові. Сніданки — окремий вид мистецтва.',
    'Номер точно як на фото, ліжко дуже зручне. Дякуємо за ранній заїзд!',
    'Ідеальне розташування — до площі Ринок п’ять хвилин пішки.',
    'Дуже приємний персонал на рецепції, допомогли з квитками в оперу.',
    'Їздили з дітьми — дітям сподобалось, нам теж. Тепло і затишно.',
    'Бронювання через сайт зайняло хвилину, все підтвердили швидко.',
    'Чудовий вид з вікна і дуже тихо вночі, виспалися ідеально.',
    'Сауна після прогулянки містом — те, що треба. Рекомендую!',
    'Відпочивали на вихідних удвох. Романтично, стильно, смачна кава.',
  ],
  4: [
    'Гарний номер і сервіс, але Wi-Fi увечері трохи повільний.',
    'Все сподобалось, тільки парковку варто бронювати заздалегідь.',
    'Затишно і чисто. Сніданок міг би бути різноманітнішим.',
    'Номер гарний, але кондиціонер трохи шумний.',
    'Хороше співвідношення ціни і якості, повернемось влітку.',
    'Усе добре, тільки ліфт іноді доводилось чекати.',
  ],
  3: ['Непогано за свою ціну, але чутно сусідів за стіною.', 'Нормально на одну ніч, але душ слабенький.'],
};

// Промокоди (validFrom/validTo відносно сьогоднішньої дати задаються в seed()).
const PROMOS = [
  { code: 'WELCOME10', percent: 10, description: 'Знижка 10% на перше бронювання', minNights: null, maxUses: null },
  { code: 'WINTER15', percent: 15, description: 'Зимова пропозиція від 3 ночей', minNights: 3, maxUses: 200 },
  { code: 'STUDENT5', percent: 5, description: 'Знижка для студентів', minNights: null, maxUses: null },
  { code: 'BLACKFRIDAY', percent: 20, description: 'Чорна п’ятниця: тиждень знижок (завершена)', minNights: null, maxUses: 50 },
];

const MESSAGES = [
  ['Ольга', 'olga@example.com', 'Чи можна заселитися з собакою середнього розміру?'],
  ['Петро', 'petro@example.com', 'Цікавить конференц-зала на 20 осіб 15 січня. Яка вартість?'],
  ['Юлія', 'yulia@example.com', 'Чи є трансфер з вокзалу пізно ввечері (після 23:00)?'],
];

export async function seed({ log = true } = {}) {
  const now = new Date().toISOString();
  const stamp = (o, createdAt = now) => ({ id: id(), createdAt, updatedAt: createdAt, ...o });
  const random = rng(2026);
  const pick = (arr) => arr[Math.floor(random() * arr.length)];
  const t = todayStr();

  const admin = stamp({
    name: 'Адміністратор',
    email: ADMIN_EMAIL,
    phone: '+380 32 000 00 00',
    role: 'admin',
    blocked: false,
    passwordHash: await bcrypt.hash(ADMIN_PASSWORD || 'admin123', 10),
  });
  const clientHash = await bcrypt.hash('user123', 10);
  // Дата реєстрації кожного клієнта — раніше за його перше бронювання (бронювання починаються з −210 днів).
  const clients = CLIENTS.map(([name, email, phone], i) =>
    stamp({ name, email, phone, role: 'user', blocked: false, passwordHash: clientHash }, `${addDays(t, -400 + i * 10)}T10:00:00.000Z`),
  );
  const guestsList = [];
  const usedEmails = new Set();
  while (guestsList.length < GUESTS_COUNT) {
    const [first, firstLat] = pick(FIRST_NAMES);
    const [last, lastLat] = pick(LAST_NAMES);
    const email = `${firstLat}.${lastLat}@example.com`;
    if (usedEmails.has(email)) continue;
    usedEmails.add(email);
    const phone = `+380 ${pick(['50', '63', '66', '67', '68', '73', '93', '95', '97', '98'])} ${String(100 + Math.floor(random() * 900))} ${String(10 + Math.floor(random() * 90))} ${String(10 + Math.floor(random() * 90))}`;
    guestsList.push(stamp(
      { name: `${first} ${last}`, email, phone, role: 'user', blocked: false, passwordHash: clientHash },
      `${addDays(t, -330 + guestsList.length * 2)}T${String(8 + (guestsList.length % 12)).padStart(2, '0')}:15:00.000Z`,
    ));
  }
  // Один гість заблокований — щоб у адмінпанелі було видно цей стан.
  guestsList[guestsList.length - 1].blocked = true;
  const otherDemo = clients.slice(1);
  // Розподіл бронювань: демо-клієнтка Олена має кілька поїздок, інші демо-клієнти — по ~10, решта — гості.
  const pickGuest = () => {
    const r = random();
    if (r < 0.014) return clients[0];
    if (r < 0.13) return pick(otherDemo);
    return pick(guestsList.slice(0, -1));
  };
  const promoWindow = [addDays(t, -32), addDays(t, -25)]; // тиждень «Чорної п’ятниці»

  const rooms = ROOMS.map(([number, title, type, pricePerNight, capacity, beds, area, floor, amenities, description, photos]) =>
    stamp({
      number, title, type, pricePerNight, capacity, beds, area, floor, amenities, description,
      image: img(photos[0]),
      gallery: photos.map(img),
      active: true,
    }),
  );

  const promoUses = {};
  // Бронювання: для кожного номера послідовно генеруємо проживання від -180 до +60 днів без перетинів.
  const bookings = [];
  for (const room of rooms) {
    let day = -180 + Math.floor(random() * 6);
    while (day < 60) {
      const nights = 1 + Math.floor(random() * (random() < 0.15 ? 8 : 4));
      if (random() < 0.62) {
        const checkIn = addDays(t, day);
        const checkOut = addDays(t, day + nights);
        const user = pickGuest();
        let status;
        if (checkOut <= t) status = random() < 0.9 ? 'completed' : 'cancelled';
        else if (checkIn <= t) status = 'confirmed';
        else status = random() < 0.55 ? 'confirmed' : random() < 0.8 ? 'pending' : 'cancelled';
        const guests = 1 + Math.floor(random() * room.capacity);
        const extras = ['breakfast', 'parking', 'transfer', 'lateCheckout'].filter((_, i) => random() < [0.45, 0.25, 0.15, 0.1][i]);
        // Дата створення — за 3–27 днів до заїзду, але не пізніше вчорашнього дня (не в майбутньому).
        let createdDay = addDays(checkIn, -(3 + Math.floor(random() * 25)));
        if (createdDay >= t) createdDay = addDays(t, -(1 + Math.floor(random() * 30)));
        const created = new Date(`${createdDay}T09:00:00.000Z`);
        // Промокод: «Чорна п’ятниця» — лише для бронювань, створених у тиждень акції; інші — випадково.
        const inBlackFriday = createdDay >= promoWindow[0] && createdDay <= promoWindow[1];
        const promo = inBlackFriday && random() < 0.5
          ? PROMOS.find((p) => p.code === 'BLACKFRIDAY')
          : random() < 0.12 ? pick(PROMOS.filter((p) => p.code !== 'BLACKFRIDAY' && (!p.minNights || nights >= p.minNights))) : null;
        const price = quoteStay(room, checkIn, checkOut, { guests, extras, promo });
        if (promo) promoUses[promo.code] = (promoUses[promo.code] || 0) + 1;
        bookings.push(stamp({
          code: `KZ-${created.toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(random() * 1679616).toString(36).toUpperCase().padStart(4, '0')}`,
          userId: user.id,
          roomId: room.id,
          checkIn,
          checkOut,
          guests,
          nights,
          pricePerNight: room.pricePerNight,
          accommodation: price.base,
          discount: price.discount,
          promoCode: promo ? promo.code : null,
          promoDiscount: price.promoDiscount,
          extras: price.extras.map(({ key, label, amount, included }) => ({ key, label, amount, included })),
          extrasTotal: price.extrasTotal,
          totalPrice: price.total,
          note: random() < 0.15 ? pick(['Пізній заїзд після 22:00', 'Потрібне дитяче ліжечко', 'Номер на вищому поверсі, якщо можливо', 'Святкуємо річницю', 'Алергія на пір’я — прохання гіпоалергенні подушки']) : '',
          status,
        }, created.toISOString()));
      }
      day += nights + Math.floor(random() * 4);
    }
  }

  // Відгуки: приблизно на половину завершених проживань, не більше одного від гостя на номер.
  const reviews = [];
  const reviewed = new Set();
  for (const b of bookings.filter((x) => x.status === 'completed')) {
    const key = `${b.userId}:${b.roomId}`;
    if (reviewed.has(key) || random() < 0.45) continue;
    reviewed.add(key);
    const r = random();
    const rating = r < 0.6 ? 5 : r < 0.92 ? 4 : 3;
    reviews.push(stamp({ roomId: b.roomId, userId: b.userId, rating, text: pick(REVIEW_TEXTS[rating]) }, `${b.checkOut}T12:00:00.000Z`));
  }

  // Гарантовані дані для демонстрації сценаріїв клієнтом user@hotel.ua.
  const olena = clients[0];
  const demoRoom = rooms.find((r) => r.number === '103');
  const demoIn = addDays(t, 75);
  const demoOut = addDays(demoIn, 3);
  const demoPrice = quoteStay(demoRoom, demoIn, demoOut, { guests: 1, extras: ['breakfast'] });
  bookings.push(stamp({
    code: 'KZ-DEMO-0001', userId: olena.id, roomId: demoRoom.id, checkIn: demoIn, checkOut: demoOut, guests: 1, nights: 3,
    pricePerNight: demoRoom.pricePerNight, accommodation: demoPrice.base, discount: demoPrice.discount, promoCode: null, promoDiscount: 0,
    extras: demoPrice.extras.map(({ key, label, amount, included }) => ({ key, label, amount, included })), extrasTotal: demoPrice.extrasTotal,
    totalPrice: demoPrice.total, note: '', status: 'pending',
  }));
  olena.favorites = rooms.filter((r) => ['202', '402', '501'].includes(r.number)).map((r) => r.id);

  const messages = MESSAGES.map(([name, email, text], i) =>
    stamp({ name, email, phone: '', text, status: i === 0 ? 'answered' : 'new' }, `${addDays(t, -i - 1)}T08:30:00.000Z`),
  );

  await db.replaceAll('users', [admin, ...clients, ...guestsList]);
  await db.replaceAll('rooms', rooms);
  await db.replaceAll('bookings', bookings);
  await db.replaceAll('reviews', reviews);
  const promos = PROMOS.map((p) => stamp({
    ...p,
    validFrom: p.code === 'BLACKFRIDAY' ? promoWindow[0] : addDays(t, -200),
    validTo: p.code === 'BLACKFRIDAY' ? promoWindow[1] : p.code === 'WINTER15' ? addDays(t, 75) : null,
    active: true,
    uses: promoUses[p.code] || 0,
  }));

  await db.replaceAll('messages', messages);
  await db.replaceAll('promos', promos);
  await db.replaceAll('meta', [{ id: 'seed', version: SEED_VERSION, seededAt: now, createdAt: now, updatedAt: now }]);
  if (log) {
    console.log(`Демо-дані v${SEED_VERSION}: ${rooms.length} номерів, ${clients.length + guestsList.length + 1} користувачів, ${bookings.length} бронювань, ${reviews.length} відгуків, ${promos.length} промокоди.`);
    console.log(`Вхід клієнта: user@hotel.ua / user123; адміністратора: ${ADMIN_EMAIL}${ADMIN_PASSWORD ? ' (пароль з ADMIN_PASSWORD)' : ' / admin123'}`);
  }
}

// Чи потрібно (пере)заповнити базу: порожня або застаріла версія демо-даних.
export async function needsSeed() {
  if (await db.isEmpty()) return true;
  const meta = await db.findById('meta', 'seed');
  return !meta || meta.version < SEED_VERSION;
}

// Пароль адміністратора з налаштувань хостингу (ADMIN_PASSWORD) має пріоритет над демо-паролем.
// Виправлення даних, згенерованих старішою версією seed: дата створення бронювання не може бути в майбутньому,
// інакше нові бронювання опиняються внизу списку в адмінпанелі (список сортується за датою створення).
export async function fixFutureCreatedAt({ log = true } = {}) {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const wrong = await db.find('bookings', { createdAt: { $gt: nowIso } });
  for (const [i, b] of wrong.entries()) {
    const createdAt = new Date(now - ((1 + (i % 30)) * 24 + (i % 9)) * 3600 * 1000).toISOString();
    await db.update('bookings', b.id, { createdAt, updatedAt: createdAt });
  }
  if (log && wrong.length) console.log(`Виправлено дату створення в ${wrong.length} бронюваннях.`);
  return wrong.length;
}

export async function ensureAdminPassword() {
  if (!ADMIN_PASSWORD) return;
  const admin = await db.findOne('users', { email: ADMIN_EMAIL });
  if (!admin) {
    await db.insert('users', {
      name: 'Адміністратор', email: ADMIN_EMAIL, phone: '', role: 'admin', blocked: false,
      passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 10),
    });
    return;
  }
  if (!(await bcrypt.compare(ADMIN_PASSWORD, admin.passwordHash))) {
    await db.update('users', admin.id, { passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 10), role: 'admin', blocked: false });
    console.log('Пароль адміністратора оновлено з ADMIN_PASSWORD');
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await db.connect();
  console.log(`Сховище даних: ${db.description}`);
  await seed();
  await db.close();
}
