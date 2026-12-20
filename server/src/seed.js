// Заповнення бази демонстраційними даними: `npm run seed` (перезаписує дані!).
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { db } from './services/db.js';
import { todayStr, addDays } from './utils/dates.js';

const id = () => crypto.randomUUID();

const ROOMS = [
  ['101', 'Стандарт з видом на місто', 'standard', 1200, 2, '1 двоспальне ліжко', 18, 1, ['Wi-Fi', 'Кондиціонер', 'Телевізор', 'Душ']],
  ['102', 'Стандарт Twin', 'standard', 1250, 2, '2 односпальні ліжка', 19, 1, ['Wi-Fi', 'Кондиціонер', 'Телевізор', 'Душ']],
  ['103', 'Економ для одного', 'standard', 850, 1, '1 односпальне ліжко', 12, 1, ['Wi-Fi', 'Душ']],
  ['201', 'Покращений номер', 'deluxe', 1900, 2, '1 king-size ліжко', 26, 2, ['Wi-Fi', 'Кондиціонер', 'Міні-бар', 'Сейф', 'Ванна', 'Сніданок']],
  ['202', 'Делюкс з балконом', 'deluxe', 2200, 3, '1 king-size + диван', 30, 2, ['Wi-Fi', 'Кондиціонер', 'Балкон', 'Міні-бар', 'Кавоварка', 'Сніданок']],
  ['203', 'Делюкс Twin', 'deluxe', 2000, 2, '2 односпальні ліжка', 27, 2, ['Wi-Fi', 'Кондиціонер', 'Міні-бар', 'Сейф', 'Сніданок']],
  ['301', 'Сімейний номер', 'family', 2600, 4, '1 двоспальне + 2 односпальні', 38, 3, ['Wi-Fi', 'Кондиціонер', 'Дитяче ліжечко', 'Холодильник', 'Сніданок']],
  ['302', 'Сімейний з двома кімнатами', 'family', 3100, 5, '2 спальні', 45, 3, ['Wi-Fi', 'Кондиціонер', 'Кухня', 'Пральна машина', 'Сніданок']],
  ['401', 'Напівлюкс', 'suite', 3500, 2, '1 king-size ліжко', 42, 4, ['Wi-Fi', 'Кондиціонер', 'Вітальня', 'Джакузі', 'Міні-бар', 'Сніданок']],
  ['402', 'Люкс «Панорама»', 'suite', 4800, 3, '1 king-size + диван', 55, 4, ['Wi-Fi', 'Кондиціонер', 'Панорамні вікна', 'Джакузі', 'Кавоварка', 'Трансфер', 'Сніданок']],
  ['501', 'Президентський люкс', 'suite', 7500, 4, '2 спальні king-size', 90, 5, ['Wi-Fi', 'Кондиціонер', 'Тераса', 'Сауна', 'Кухня', 'Трансфер', 'Сніданок']],
  ['104', 'Стандарт для людей з інвалідністю', 'standard', 1200, 2, '1 двоспальне ліжко', 22, 1, ['Wi-Fi', 'Кондиціонер', 'Безбар’єрний доступ', 'Душ']],
];

const DESCRIPTIONS = {
  standard: 'Затишний номер для короткої ділової поїздки або вихідних у місті. Все необхідне для комфортного відпочинку.',
  deluxe: 'Просторий номер підвищеного комфорту з якісними меблями, ортопедичними матрацами та сніданком у ціні.',
  family: 'Номер для родин з дітьми: окрема зона для сну дітей, багато місця для речей і зручності для тривалого проживання.',
  suite: 'Розкішний номер з окремою вітальнею, преміальною косметикою, вечірнім сервісом та особливою увагою персоналу.',
};

export async function seed() {
  const now = new Date().toISOString();
  const stamp = (o) => ({ id: id(), createdAt: now, updatedAt: now, ...o });

  const admin = stamp({
    name: 'Адміністратор',
    email: 'admin@hotel.ua',
    phone: '+380 32 000 00 00',
    role: 'admin',
    blocked: false,
    passwordHash: await bcrypt.hash('admin123', 10),
  });
  const user = stamp({
    name: 'Олена Коваленко',
    email: 'user@hotel.ua',
    phone: '+380 67 123 45 67',
    role: 'user',
    blocked: false,
    passwordHash: await bcrypt.hash('user123', 10),
  });
  const user2 = stamp({
    name: 'Андрій Мельник',
    email: 'andriy@hotel.ua',
    phone: '+380 50 765 43 21',
    role: 'user',
    blocked: false,
    passwordHash: await bcrypt.hash('user123', 10),
  });

  const rooms = ROOMS.map(([number, title, type, pricePerNight, capacity, beds, area, floor, amenities]) =>
    stamp({ number, title, type, pricePerNight, capacity, beds, area, floor, amenities, description: DESCRIPTIONS[type], image: '', active: true }),
  );
  const byNo = (n) => rooms.find((r) => r.number === n);

  const t = todayStr();
  const mk = (u, room, inOff, nights, status, guests = 2) => {
    const total = room.pricePerNight * nights;
    const discount = nights >= 7 ? Math.round(total * 0.1) : 0;
    return stamp({
      userId: u.id,
      roomId: room.id,
      checkIn: addDays(t, inOff),
      checkOut: addDays(t, inOff + nights),
      guests: Math.min(guests, room.capacity),
      nights,
      pricePerNight: room.pricePerNight,
      discount,
      totalPrice: total - discount,
      note: '',
      status,
    });
  };

  const bookings = [
    mk(user, byNo('201'), -20, 3, 'completed'),
    mk(user, byNo('402'), 5, 2, 'confirmed'),
    mk(user, byNo('101'), 14, 7, 'pending'),
    mk(user2, byNo('301'), -1, 4, 'confirmed', 4),
    mk(user2, byNo('202'), -40, 2, 'completed'),
    mk(user2, byNo('401'), 10, 3, 'cancelled'),
    mk(user2, byNo('102'), 2, 2, 'pending'),
  ];

  const reviews = [
    stamp({ roomId: byNo('201').id, userId: user.id, rating: 5, text: 'Чудовий номер і смачні сніданки. Обов’язково повернусь!' }),
    stamp({ roomId: byNo('202').id, userId: user2.id, rating: 4, text: 'Гарний балкон з видом, але трохи чутно вулицю.' }),
  ];

  await db.replaceAll('users', [admin, user, user2]);
  await db.replaceAll('rooms', rooms);
  await db.replaceAll('bookings', bookings);
  await db.replaceAll('reviews', reviews);
  console.log(`Готово: ${rooms.length} номерів, 3 користувачі, ${bookings.length} бронювань.`);
  console.log('Вхід адміністратора: admin@hotel.ua / admin123; клієнта: user@hotel.ua / user123');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await db.connect();
  console.log(`Сховище даних: ${db.description}`);
  await seed();
  await db.close();
}
