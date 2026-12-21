export const ROOM_TYPES = {
  standard: 'Стандарт',
  deluxe: 'Делюкс',
  family: 'Сімейний',
  suite: 'Люкс',
};

export const STATUS = {
  pending: { label: 'Очікує підтвердження', color: 'warning' },
  confirmed: { label: 'Підтверджено', color: 'success' },
  cancelled: { label: 'Скасовано', color: 'secondary' },
  completed: { label: 'Завершено', color: 'info' },
};

const money = new Intl.NumberFormat('uk-UA', { style: 'currency', currency: 'UAH', maximumFractionDigits: 0 });
export const formatMoney = (n) => money.format(n || 0);

export function formatDate(s) {
  if (!s) return '';
  return new Date(`${s.slice(0, 10)}T00:00:00`).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function todayStr(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('sv-SE'); // YYYY-MM-DD у локальному часовому поясі
}

export function addDays(s, n) {
  const d = new Date(`${s}T00:00:00`);
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('sv-SE');
}

export function nightsBetween(a, b) {
  if (!a || !b) return 0;
  return Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);
}

export function pluralNights(n) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} ніч`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} ночі`;
  return `${n} ночей`;
}

// Відмінювання іменника після числа: plural(5, ['номер', 'номери', 'номерів']).
export function plural(n, [one, few, many]) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} ${one}`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} ${few}`;
  return `${n} ${many}`;
}
