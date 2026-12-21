# Веб-орієнтована система бронювання готелю

Живий сайт: https://hotel-booking-h0zk.onrender.com

Курсова робота з дисципліни «Веб-технології та веб-дизайн».
Вебзастосунок для умовного готелю «Карпатська Зоря»: каталог номерів, пошук вільних номерів за датами,
онлайн-бронювання, особистий кабінет клієнта та адміністративна панель.

## Можливості

| Роль | Функції |
|---|---|
| Гість | сторінки «Про готель» (послуги, галерея) і «Контакти» (форма звернень, карта, FAQ), перегляд каталогу, фільтри (тип, ціна, місткість, текстовий пошук, сортування), пошук вільних номерів за датами, сторінка номера із зайнятими датами, відгуками та схожими номерами, реєстрація |
| Клієнт | бронювання з автоматичним розрахунком вартості (знижка 10% від 7 ночей), перевірка конфлікту дат, особистий кабінет (активні бронювання та історія, скасування, редагування профілю, зміна пароля), відгуки після проживання |
| Адміністратор | статистика (дохід, завантаженість, заїзди, графіки доходу за місяцями і бронювань за категоріями), звернення з форми контактів, керування бронюваннями (підтвердити / завершити / скасувати), CRUD номерів з попереднім переглядом картки, керування користувачами (роль, блокування) |

## Технології

- **Клієнт:** React 19, React Router 7, Vite 8, Bootstrap 5 + Bootstrap Icons; власна верстка на CSS Grid і Flexbox, адаптивна до мобільних.
- **Сервер:** Node.js (≥ 20), Express 5, JWT-автентифікація (jsonwebtoken), хешування паролів (bcryptjs).
- **Зберігання даних:** хмарна БД **MongoDB Atlas** (офіційний драйвер `mongodb`); якщо `MONGODB_URI` не задано, застосунок працює з локальними JSON-файлами (`server/data/*.json`). Обидва сховища реалізують спільний інтерфейс репозиторію (`server/src/services/db.js`), тож маршрути від типу сховища не залежать.
- **Хостинг:** Render (безкоштовний план), конфігурація в `render.yaml`.
- **Тести:** вбудований у Node.js `node:test`: модульні тести та інтеграційні тести REST API, які проганяються і на JSON-файлах, і на MongoDB.

Сторінки: Головна, Номери (каталог), Сторінка номера, Про готель, Контакти, Вхід, Реєстрація, Мій кабінет, Адмінпанель (5 вкладок: Огляд, Бронювання, Номери, Користувачі, Звернення), 404.

Перевикористовувана компонента **`RoomCard`** використовується в 4 місцях: Головна (найкращі номери), Каталог,
Сторінка номера («Схожі номери»), Адмінпанель (попередній перегляд у формі номера).
Також перевикористовуються `SearchForm` (Головна, Каталог), `ReviewCard` (Головна, Сторінка номера), `StatusBadge` (Кабінет, Адмінпанель), `RoomImage` (картки, галерея, кабінет), `RoomGallery`, `RatingStars`, `Alert`, `Loader`, `EmptyState`.

## Встановлення та запуск

Потрібен Node.js 20 або новіший.

```bash
npm install        # встановлює залежності кореня, server/ і client/
npm run build      # збирає React-клієнт у client/dist
npm start          # запускає сервер: http://localhost:3001
```

Під час першого запуску база автоматично заповнюється демонстраційними даними: 16 номерів з фото,
8 користувачів, 567 бронювань за пів року і 95 відгуків (генеруються детерміновано, без перетинів дат).
Якщо версія демо-даних (`SEED_VERSION` у `server/src/seed.js`) збільшена, розгорнутий сервер одноразово перезаповнить базу.
Скинути дані до початкового стану: `npm run seed`.

Режим розробки (сервер з автоперезапуском + Vite з гарячим оновленням на http://localhost:5173):

```bash
npm run dev
```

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
│       ├── pages/                   # Home, Catalog, RoomDetails, Login, Register, Account, NotFound
│       │   └── admin/               # Admin, AdminStats, AdminBookings, AdminRooms, RoomForm, AdminUsers
│       ├── utils/format.js          # форматування дат, грошей, статусів
│       └── styles/main.css          # власні стилі (Grid, Flexbox)
├── server/                 # REST API (Express)
│   ├── src/
│   │   ├── index.js, app.js, config.js, seed.js
│   │   ├── routes/          # auth, rooms, bookings, admin
│   │   ├── middleware/      # auth (JWT, ролі), errors
│   │   ├── services/        # db (репозиторій), availability, booking
│   │   │   └── stores/      # mongoStore (MongoDB Atlas), fileStore (JSON), query (фільтри)
│   │   └── utils/           # dates, validate, httpError
│   ├── data/                # JSON-файли бази (створюються автоматично)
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
| GET | /api/rooms | усі | каталог; параметри `checkIn, checkOut, guests, type, minPrice, maxPrice, q, sort` |
| GET | /api/rooms/:id | усі | деталі номера з рейтингом |
| GET | /api/rooms/:id/busy | усі | зайняті періоди |
| GET | /api/rooms/:id/quote | усі | доступність і вартість на дати |
| GET / POST | /api/rooms/:id/reviews | усі / клієнт | відгуки |
| POST | /api/bookings | клієнт | створити бронювання (статус `pending`) |
| GET | /api/bookings/my | клієнт | мої бронювання |
| PATCH | /api/bookings/:id/cancel | клієнт | скасувати |
| GET | /api/admin/stats | адмін | статистика |
| GET / PATCH | /api/admin/bookings[/:id] | адмін | список, зміна статусу |
| GET / POST / PUT / DELETE | /api/admin/rooms[/:id] | адмін | CRUD номерів |
| GET / PATCH | /api/admin/users[/:id] | адмін | користувачі, роль, блокування |
| GET / PATCH / DELETE | /api/admin/messages[/:id] | адмін | звернення з форми контактів |
| POST | /api/messages | усі | надіслати звернення |
| GET | /api/rooms/reviews/latest | усі | останні відгуки (головна) |
| GET | /api/rooms/summary/public | усі | показники готелю (сторінка «Про готель») |

## Модель даних

- **User** `{ id, name, email, phone, passwordHash, role: user|admin, blocked, createdAt, updatedAt }`
- **Room** `{ id, number, title, type: standard|deluxe|family|suite, description, pricePerNight, capacity, beds, area, floor, amenities[], image, gallery[], active, createdAt, updatedAt }`
- **Booking** `{ id, userId → User, roomId → Room, checkIn, checkOut, guests, nights, pricePerNight, discount, totalPrice, note, status: pending|confirmed|cancelled|completed, createdAt, updatedAt }`
- **Review** `{ id, userId → User, roomId → Room, rating 1..5, text, createdAt }`
- **Message** `{ id, name, email, phone, text, status: new|answered, createdAt }`
- **Meta** `{ id: 'seed', version }` — версія демо-даних

Колекції MongoDB: `users`, `rooms`, `bookings`, `reviews`, `messages`, `meta`. Індекси: унікальні `users.email`, `rooms.number`,
`reviews (roomId, userId)`; складений `bookings (roomId, status, checkIn, checkOut)` для пошуку перетинів дат.

## Основні алгоритми

**Перевірка доступності.** Номер вільний на період `[checkIn, checkOut)`, якщо немає бронювання цього номера
зі статусом `pending` або `confirmed`, для якого `checkIn < b.checkOut` і `b.checkIn < checkOut`.
День виїзду одного гостя може бути днем заїзду іншого. Перевірка й запис нового бронювання виконуються
послідовно для кожного номера, тому два одночасні запити не можуть зайняти ті самі дати.

**Розрахунок вартості.** `ночі × ціна за ніч`; від 7 ночей знижка 10%. Обмеження: заїзд не в минулому,
виїзд пізніше заїзду, не більше 30 ночей, кількість гостей не більша за місткість.

**Життєвий цикл бронювання.** `pending` (створено клієнтом) → `confirmed` (адміністратор) → `completed`;
з `pending` або `confirmed` можливе `cancelled` (клієнтом або адміністратором).
Відгук можна залишити лише після проживання, один на номер.
