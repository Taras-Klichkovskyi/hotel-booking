# Веб-орієнтована система бронювання готелю

Живий сайт: https://hotel-booking-h0zk.onrender.com

Курсова робота з дисципліни «Веб-технології та веб-дизайн».
Вебзастосунок для умовного готелю «Карпатська Зоря»: каталог номерів, пошук вільних номерів за датами,
онлайн-бронювання, особистий кабінет клієнта та адміністративна панель.

## Можливості

| Роль | Функції |
|---|---|
| Гість | сторінки «Про готель» (послуги, галерея) і «Контакти» (форма звернень, карта, FAQ), перегляд каталогу з фільтрами (кілька типів, ціна, площа, поверх, рейтинг, зручності, текстовий пошук), сортуванням і пагінацією (параметри зберігаються в URL), пошук вільних номерів за датами, сторінка номера з календарем цін і зайнятості на 2 місяці, відгуками та схожими номерами, реєстрація |
| Клієнт | бронювання з детальним розрахунком вартості (сезонні ціни й вихідні, знижка за тривале проживання, промокод, додаткові послуги), вибір дат кліком у календарі, перевірка конфлікту дат, код бронювання, обрані номери, особистий кабінет (активні бронювання, історія, обране, скасування, профіль, зміна пароля), відгуки після проживання |
| Адміністратор | статистика (дохід, завантаженість, заїзди, графіки доходу за місяцями і бронювань за категоріями), звернення з форми контактів, бронювання за телефонним дзвінком для гостя (ім’я, телефон, одразу підтверджене), керування бронюваннями (пошук за кодом / гостем / номером, фільтр за статусом, пагінація, експорт у CSV, підтвердити / завершити / скасувати), промокоди (створення, термін дії, ліміт використань, мінімум ночей, вимкнення), CRUD номерів з попереднім переглядом картки, керування користувачами (роль, блокування) |

## Технології

- **Клієнт:** React 19, React Router 7, Vite 8, Bootstrap 5 + Bootstrap Icons; власна верстка на CSS Grid і Flexbox, адаптивна до мобільних.
- **Сервер:** Node.js (≥ 20), Express 5, JWT-автентифікація (jsonwebtoken), хешування паролів (bcryptjs).
- **Зберігання даних:** хмарна БД **MongoDB Atlas** (офіційний драйвер `mongodb`); якщо `MONGODB_URI` не задано, застосунок працює з локальними JSON-файлами (`server/data/*.json`). Обидва сховища реалізують спільний інтерфейс репозиторію (`server/src/services/db.js`), тож маршрути від типу сховища не залежать.
- **Хостинг:** Render (безкоштовний план), конфігурація в `render.yaml`.
- **Тести:** вбудований у Node.js `node:test`: модульні тести та інтеграційні тести REST API, які проганяються і на JSON-файлах, і на MongoDB.

Сторінки: Головна, Номери (каталог), Сторінка номера, Про готель, Контакти, Вхід, Реєстрація, Мій кабінет, Адмінпанель (6 вкладок: Огляд, Бронювання, Номери, Промокоди, Користувачі, Звернення), 404.

Перевикористовувана компонента **`RoomCard`** використовується в 5 місцях: Головна (найкращі номери), Каталог,
Сторінка номера («Схожі номери»), Кабінет (вкладка «Обране»), Адмінпанель (попередній перегляд у формі номера).
Також перевикористовуються `SearchForm` (Головна, Каталог), `ReviewCard` (Головна, Сторінка номера), `StatusBadge` (Кабінет, Адмінпанель), `RoomImage` (картки, галерея, кабінет), `Pagination` (Каталог, Адмінпанель → Бронювання), `PromoInput` (Сторінка номера, Адмінпанель → бронювання за дзвінком), `FavoriteButton` (картка номера, сторінка номера), `AvailabilityCalendar`, `RoomGallery`, `RatingStars`, `Alert`, `Loader`, `EmptyState`.

## Встановлення та запуск

Потрібен Node.js 20 або новіший.

```bash
npm install        # встановлює залежності кореня, server/ і client/
npm run build      # збирає React-клієнт у client/dist
npm start          # запускає сервер: http://localhost:3001
```

Під час першого запуску база автоматично заповнюється демонстраційними даними: 16 номерів з фото,
56 користувачів (адміністратор, 7 демо-клієнтів і 48 гостей), ~540 бронювань за період від −6 до +2 місяців
(з послугами, промокодами й кодами бронювань), ~180 відгуків, 4 промокоди і 3 звернення.
Дані генеруються детерміновано (фіксований seed генератора), без перетинів дат; ціни бронювань рахуються тим самим алгоритмом, що й на сайті.
Якщо версія демо-даних (`SEED_VERSION` у `server/src/seed.js`) збільшена, розгорнутий сервер одноразово перезаповнить базу.
Скинути дані до початкового стану: `npm run seed`.

Режим розробки (сервер з автоперезапуском + Vite з гарячим оновленням на http://localhost:5173):

```bash
npm run dev
```

Навантажувальний тест (сервер має бути запущений): `npm run perf` або `npm run perf -- https://адреса-сайту`
(200 запитів на сценарій, 20 одночасних; виводить середній час, медіану, p95 і запитів/с).

Тести: `npm test` (на JSON-файлах). Ті самі тести на MongoDB:
`TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test` (створюється і видаляється тимчасова база).

### Підключення хмарної БД MongoDB Atlas

1. Створити безкоштовний кластер M0 на https://www.mongodb.com/cloud/atlas.
2. Database Access: створити користувача; Network Access: дозволити `0.0.0.0/0`.
3. Connect → Drivers: скопіювати рядок підключення, додати назву бази `/hotel`.
4. Задати змінну середовища `MONGODB_URI` (локально — у терміналі, на хостингу — у налаштуваннях).
   Під час першого запуску порожня база заповнюється демонстраційними даними, створюються індекси.

### Розгортання в інтернеті (Render)

1. Render → **New → Blueprint** → обрати GitHub-репозиторій (використовується `render.yaml`).
2. Вказати значення `MONGODB_URI`; `JWT_SECRET` генерується автоматично.
3. Після збирання сайт доступний за адресою вигляду `https://hotel-booking-xxxx.onrender.com` (розгорнута версія: https://hotel-booking-h0zk.onrender.com).
   На безкоштовному плані сервіс «засинає» після 15 хв без запитів, перше відкриття триває до хвилини.

### Демо-облікові записи

На публічному сайті пароль адміністратора задається змінною `ADMIN_PASSWORD` у налаштуваннях хостингу
(при запуску сервер оновлює пароль облікового запису `admin@hotel.ua`); на сторінці входу підказка показує лише клієнтський доступ.
Локально без `ADMIN_PASSWORD` діє демо-пароль `admin123`.

| Роль | Email | Пароль |
|---|---|---|
| Адміністратор | admin@hotel.ua | admin123 |
| Клієнт | user@hotel.ua | user123 |
| Клієнти | andriy@, maria@, ivan@, natalia@, dmytro@, sofia@hotel.ua | user123 |
| Гості (згенеровані) | `ім’я.прізвище@example.com`, напр. у вкладці «Користувачі» | user123 |

### Змінні середовища (необов’язково)

Див. `server/.env.example`: `PORT` (3001), `JWT_SECRET`, `MONGODB_URI`, `MONGODB_DB`, `DATA_DIR`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

Фото номерів і готелю: Unsplash (https://unsplash.com, ліцензія Unsplash License, вільне використання), збережені в `client/public/images`.

## Структура проєкту

```
hotel-booking/
├── package.json            # скрипти install / build / start / dev / test
├── client/                 # React-застосунок (Vite)
│   ├── index.html
│   ├── vite.config.js      # проксі /api → localhost:3001 у режимі розробки
│   └── src/
│       ├── main.jsx, App.jsx        # точка входу, маршрути
│       ├── api/client.js            # звернення до REST API
│       ├── context/AuthContext.jsx  # стан авторизації
│       ├── components/              # RoomCard, SearchForm, StatusBadge, Header, Footer, ...
│       ├── pages/                   # Home, Catalog, RoomDetails, About, Contacts, Login, Register, Account, NotFound
│       │   └── admin/               # Admin, AdminStats, AdminBookings, AdminRooms, RoomForm, AdminPromos, AdminUsers, AdminMessages
│       ├── utils/format.js          # форматування дат, грошей, статусів
│       └── styles/main.css          # власні стилі (Grid, Flexbox)
├── server/                 # REST API (Express)
│   ├── src/
│   │   ├── index.js, app.js, config.js, seed.js
│   │   ├── routes/          # auth, rooms, bookings, admin, messages
│   │   ├── middleware/      # auth (JWT, ролі), errors
│   │   ├── services/        # db (репозиторій), availability, booking, pricing, ratings
│   │   │   └── stores/      # mongoStore (MongoDB Atlas), fileStore (JSON), query (фільтри)
│   │   └── utils/           # dates, validate, httpError
│   ├── data/                # JSON-файли бази (створюються автоматично)
│   ├── scripts/perf.js      # навантажувальний тест
│   └── tests/               # unit.test.js, query.test.js, api.test.js
├── render.yaml             # розгортання на Render
└── docs/screenshots/       # знімки екрана інтерфейсу
```

## REST API

| Метод | Шлях | Доступ | Опис |
|---|---|---|---|
| GET | /api/health | усі | перевірка роботи сервера і типу сховища |
| POST | /api/auth/register | усі | реєстрація |
| POST | /api/auth/login | усі | вхід, повертає JWT |
| GET / PUT | /api/auth/me | клієнт | профіль, зміна даних і пароля |
| GET / POST / DELETE | /api/auth/me/favorites[/:roomId] | клієнт | обрані номери |
| GET | /api/rooms | усі | каталог; параметри `checkIn, checkOut, guests, type (список), minPrice, maxPrice, minArea, floor (список), amenities (список, усі мають бути), minRating, q, sort (price-asc, price-desc, rating, capacity, area), limit, page` → `{ rooms, total, page, pages }` |
| GET | /api/rooms/meta/filters | усі | дані для фільтрів: зручності з кількістю номерів, поверхи, діапазон цін |
| GET | /api/rooms/meta/pricing | усі | правила ціноутворення: сезони, вихідні, знижки, додаткові послуги |
| GET | /api/rooms/:id | усі | деталі номера з рейтингом |
| GET | /api/rooms/:id/busy | усі | зайняті періоди |
| GET | /api/rooms/:id/quote | усі | доступність і детальний розрахунок; параметри `checkIn, checkOut, guests, promo, extras` |
| GET | /api/rooms/:id/calendar | усі | ціна і зайнятість кожної ночі; параметри `from, days` (до 120) |
| GET / POST | /api/rooms/:id/reviews | усі / клієнт | відгуки |
| POST | /api/bookings | клієнт (не адмін) | створити бронювання (статус `pending`); тіло `roomId, checkIn, checkOut, guests, extras[], promo, note` |
| GET | /api/bookings/my | клієнт | мої бронювання |
| PATCH | /api/bookings/:id/cancel | клієнт | скасувати |
| GET | /api/admin/stats | адмін | статистика |
| GET / PATCH | /api/admin/bookings[/:id] | адмін | список (`status`, пошук `q`), зміна статусу |
| POST | /api/admin/bookings | адмін | бронювання за дзвінком: поля бронювання + `guest { name, phone, email? }`, статус `confirmed` |
| GET / POST / PUT / DELETE | /api/admin/promos[/:id] | адмін | CRUD промокодів |
| GET / POST / PUT / DELETE | /api/admin/rooms[/:id] | адмін | CRUD номерів |
| GET / PATCH | /api/admin/users[/:id] | адмін | користувачі, роль, блокування |
| GET / PATCH / DELETE | /api/admin/messages[/:id] | адмін | звернення з форми контактів |
| POST | /api/messages | усі | надіслати звернення |
| GET | /api/rooms/reviews/latest | усі | останні відгуки (головна) |
| GET | /api/rooms/summary/public | усі | показники готелю (сторінка «Про готель») |

## Модель даних

- **User** `{ id, name, email, phone, passwordHash, role: user|admin, blocked, favorites[] → Room, createdAt, updatedAt }`
- **Room** `{ id, number, title, type: standard|deluxe|family|suite, description, pricePerNight, capacity, beds, area, floor, amenities[], image, gallery[], active, createdAt, updatedAt }`
- **Booking** `{ id, code, userId → User | null, guest { name, phone, email } | null, source: site|phone, createdBy, roomId → Room, checkIn, checkOut, guests, nights, pricePerNight, accommodation, discount, promoCode, promoDiscount, extras[{ key, label, amount, included }], extrasTotal, totalPrice, note, status: pending|confirmed|cancelled|completed, createdAt, updatedAt }`
- **Review** `{ id, userId → User, roomId → Room, rating 1..5, text, createdAt }`
- **Message** `{ id, name, email, phone, text, status: new|answered, createdAt }`
- **Promo** `{ id, code, percent 1..50, description, validFrom, validTo, maxUses, uses, minNights, active }`
- **Meta** `{ id: 'seed', version }` — версія демо-даних

Колекції MongoDB: `users`, `rooms`, `bookings`, `reviews`, `messages`, `promos`, `meta`. Індекси: унікальні `users.email`, `rooms.number`, `promos.code`,
`reviews (roomId, userId)`; складений `bookings (roomId, status, checkIn, checkOut)` для пошуку перетинів дат.

## Основні алгоритми

**Перевірка доступності.** Номер вільний на період `[checkIn, checkOut)`, якщо немає бронювання цього номера
зі статусом `pending` або `confirmed`, для якого `checkIn < b.checkOut` і `b.checkIn < checkOut`.
День виїзду одного гостя може бути днем заїзду іншого. Перевірка й запис нового бронювання виконуються
послідовно для кожного номера, тому два одночасні запити не можуть зайняти ті самі дати.

**Розрахунок вартості** (`server/src/services/pricing.js`). Ціна рахується окремо для кожної ночі:
`базова ціна × сезонний коефіцієнт × коефіцієнт вихідних`, де сезон — новорічні свята (20.12–08.01) ×1,25,
літо (червень–серпень) ×1,15, низький сезон (березень, листопад) ×0,9; ночі з п’ятниці та суботи ×1,1.
Сума ночей → знижка за тривале проживання (від 7 ночей 10%, від 14 — 15%) → промокод (відсоток від суми після знижки;
перевіряються активність, термін дії, ліміт використань і мінімум ночей) → додаткові послуги (сніданок 250 грн за гостя за ніч,
паркінг 200 грн за ніч, трансфер 600 грн, пізній виїзд 500 грн; послуга безкоштовна, якщо вже входить у зручності номера).
Обмеження: заїзд не в минулому, виїзд пізніше заїзду, не більше 30 ночей, кількість гостей не більша за місткість.
Сервер завжди перераховує вартість сам, клієнт лише показує розрахунок.

**Фільтрація каталогу.** Послідовно застосовуються фільтри за датами (відкидаються номери з перетином активних бронювань,
один запит до БД), місткістю, типами, ціною, площею, поверхами, зручностями (номер має містити всі обрані), текстом і
рейтингом; потім сортування і поділ на сторінки.

**Життєвий цикл бронювання.** `pending` (створено клієнтом) → `confirmed` (адміністратор) → `completed`;
з `pending` або `confirmed` можливе `cancelled` (клієнтом або адміністратором).
Відгук можна залишити лише після проживання, один на номер.
