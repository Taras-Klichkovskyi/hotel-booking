// Календар зайнятості номера з ціною кожної ночі (сезон, вихідні).
// Перший клік — дата заїзду, другий — дата виїзду. Діапазон із зайнятою ніччю обрати не можна.
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import { todayStr, addDays } from '../utils/format.js';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
const monthTitle = (ym) => {
  const name = new Date(`${ym}-01T00:00:00`).toLocaleDateString('uk-UA', { month: 'long' });
  return `${name[0].toUpperCase()}${name.slice(1)} ${ym.slice(0, 4)}`;
};
const shiftMonth = (ym, n) => {
  const d = new Date(`${ym}-01T00:00:00`);
  d.setMonth(d.getMonth() + n);
  return d.toLocaleDateString('sv-SE').slice(0, 7);
};
const daysInMonth = (ym) => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();

export default function AvailabilityCalendar({ roomId, checkIn, checkOut, onSelect, reloadKey }) {
  const today = todayStr();
  const firstMonth = today.slice(0, 7);
  const [month, setMonth] = useState((checkIn || today).slice(0, 7));
  const [days, setDays] = useState({});
  const [hint, setHint] = useState('');

  // Завантажуємо два місяці, що показуються, одним запитом.
  useEffect(() => {
    const start = month === firstMonth ? today : `${month}-01`;
    const end = `${shiftMonth(month, 1)}-${String(daysInMonth(shiftMonth(month, 1))).padStart(2, '0')}`;
    const count = Math.round((new Date(`${end}T00:00:00`) - new Date(`${start}T00:00:00`)) / 86400000) + 1;
    api
      .roomCalendar(roomId, start, count)
      .then((d) => setDays(Object.fromEntries(d.days.map((x) => [x.date, x]))))
      .catch(() => setDays({}));
  }, [roomId, month, reloadKey, firstMonth, today]);

  const pick = (date) => {
    setHint('');
    if (!checkIn || checkOut || date <= checkIn) {
      if (days[date]?.busy) return;
      onSelect({ checkIn: date, checkOut: '' });
      return;
    }
    // Перевіряємо, що всі ночі між заїздом і виїздом вільні.
    for (let d = checkIn; d < date; d = addDays(d, 1)) {
      if (days[d]?.busy) {
        setHint('У вибраному діапазоні є зайняті ночі');
        onSelect({ checkIn: '', checkOut: '' });
        return;
      }
    }
    onSelect({ checkIn, checkOut: date });
  };

  const months = useMemo(() => [month, shiftMonth(month, 1)], [month]);

  return (
    <div className="avail-cal">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <button type="button" className="btn btn-sm btn-outline-secondary" disabled={month <= firstMonth} onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Попередній місяць">
          <i className="bi bi-chevron-left" />
        </button>
        <div className="small text-muted">Оберіть дату заїзду, потім виїзду</div>
        <button type="button" className="btn btn-sm btn-outline-secondary" disabled={month >= shiftMonth(firstMonth, 10)} onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Наступний місяць">
          <i className="bi bi-chevron-right" />
        </button>
      </div>
      <div className="avail-cal__months">
        {months.map((ym) => {
          const offset = (new Date(`${ym}-01T00:00:00`).getDay() + 6) % 7; // понеділок — перший день
          const total = daysInMonth(ym);
          return (
            <div key={ym}>
              <div className="avail-cal__title">{monthTitle(ym)}</div>
              <div className="avail-cal__grid">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="avail-cal__wd">{w}</div>
                ))}
                {Array.from({ length: offset }, (_, i) => <div key={`e${i}`} />)}
                {Array.from({ length: total }, (_, i) => {
                  const date = `${ym}-${String(i + 1).padStart(2, '0')}`;
                  const info = days[date];
                  const past = date < today;
                  const inRange = checkIn && checkOut && date > checkIn && date < checkOut;
                  const cls = [
                    'avail-cal__day',
                    past && 'is-past',
                    info?.busy && 'is-busy',
                    info?.weekend && 'is-weekend',
                    info?.season && (info.season.startsWith('Низький') ? 'is-low' : 'is-high'),
                    (date === checkIn || date === checkOut) && 'is-edge',
                    inRange && 'is-range',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  const title = past ? '' : info?.busy ? 'Зайнято' : info ? `${info.price} грн${info.season ? ` · ${info.season}` : ''}${info.weekend ? ' · вихідні' : ''}` : '';
                  return (
                    <button type="button" key={date} className={cls} disabled={past || (!info && date !== checkOut)} onClick={() => pick(date)} title={title}>
                      <span>{i + 1}</span>
                      {info && !past && !info.busy && <small>{info.price}</small>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="avail-cal__legend small text-muted">
        <span><i className="dot dot--free" />вільно</span>
        <span><i className="dot dot--busy" />зайнято</span>
        <span><i className="dot dot--high" />свята / літо</span>
        <span><i className="dot dot--low" />низький сезон</span>
        <span><i className="dot dot--sel" />обрані дати</span>
      </div>
      {hint && <div className="text-danger small mt-1">{hint}</div>}
    </div>
  );
}
