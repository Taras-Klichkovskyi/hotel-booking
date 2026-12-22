// Бронювання за телефонним дзвінком: адміністратор обирає номер і дати, вводить дані гостя.
// Вартість рахується тим самим сервером, що й для клієнтів; бронювання одразу підтверджене.
import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import Alert from '../../components/Alert.jsx';
import PromoInput from '../../components/PromoInput.jsx';
import { ROOM_TYPES, formatMoney, todayStr, addDays, pluralNights, nightsBetween } from '../../utils/format.js';

const EMPTY = { roomId: '', checkIn: '', checkOut: '', guests: 1, name: '', phone: '', email: '', note: '' };

export default function PhoneBookingForm({ onCreated, onClose }) {
  const [rooms, setRooms] = useState([]);
  const [extrasMeta, setExtrasMeta] = useState({});
  const [form, setForm] = useState(EMPTY);
  const [extras, setExtras] = useState([]);
  const [promo, setPromo] = useState('');
  const [promoError, setPromoError] = useState('');
  const [formKey, setFormKey] = useState(0);
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.rooms({ sort: 'price-asc' }).then((d) => setRooms(d.rooms)).catch((e) => setError(e.message));
    api.pricingMeta().then((d) => setExtrasMeta(d.extras)).catch(() => {});
  }, []);

  const room = rooms.find((r) => r.id === form.roomId);

  // Перевірка доступності та розрахунок вартості при зміні параметрів.
  useEffect(() => {
    setQuote(null);
    setQuoteError('');
    if (!form.roomId || !form.checkIn || !form.checkOut) return;
    let cancelled = false;
    api
      .quote(form.roomId, { checkIn: form.checkIn, checkOut: form.checkOut, guests: form.guests, promo, extras })
      .then((q) => !cancelled && setQuote(q))
      .catch((e) => {
        if (cancelled) return;
        if (promo) {
          // Промокод не підходить для цих дат (напр. замало ночей): показуємо причину й рахуємо без нього.
          setPromoError(e.message);
          setPromo('');
        } else setQuoteError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [form.roomId, form.checkIn, form.checkOut, form.guests, promo, extras]);

  const set = (k) => (e) => {
    const v = e.target.value;
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === 'checkIn' && v && (!f.checkOut || f.checkOut <= v)) next.checkOut = addDays(v, 1);
      if (k === 'roomId') next.guests = 1;
      return next;
    });
  };
  const toggleExtra = (key) => setExtras((l) => (l.includes(key) ? l.filter((x) => x !== key) : [...l, key]));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const { booking } = await api.admin.createBooking({
        roomId: form.roomId,
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        guests: Number(form.guests),
        extras,
        promo: promo || undefined,
        note: form.note,
        guest: { name: form.name, phone: form.phone, email: form.email },
      });
      onCreated(booking);
      setForm(EMPTY);
      setExtras([]);
      setPromo('');
      setFormKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card card-body mb-3" onSubmit={submit}>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <h3 className="h6 mb-0"><i className="bi bi-telephone me-1" />Бронювання за дзвінком</h3>
        <button type="button" className="btn-close" onClick={onClose} aria-label="Закрити" />
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <div className="row g-2">
        <div className="col-md-6">
          <label className="form-label small" htmlFor="pb-room">Номер</label>
          <select id="pb-room" className="form-select form-select-sm" required value={form.roomId} onChange={set('roomId')}>
            <option value="">Оберіть номер</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                № {r.number} · {r.title} ({ROOM_TYPES[r.type]}, до {r.capacity} гостей, {r.pricePerNight} грн)
              </option>
            ))}
          </select>
        </div>
        <div className="col-4 col-md-2">
          <label className="form-label small" htmlFor="pb-in">Заїзд</label>
          <input id="pb-in" type="date" className="form-control form-control-sm" required min={todayStr()} value={form.checkIn} onChange={set('checkIn')} />
        </div>
        <div className="col-4 col-md-2">
          <label className="form-label small" htmlFor="pb-out">Виїзд</label>
          <input id="pb-out" type="date" className="form-control form-control-sm" required min={form.checkIn ? addDays(form.checkIn, 1) : todayStr(1)} value={form.checkOut} onChange={set('checkOut')} />
        </div>
        <div className="col-4 col-md-2">
          <label className="form-label small" htmlFor="pb-g">Гостей</label>
          <select id="pb-g" className="form-select form-select-sm" value={form.guests} onChange={set('guests')}>
            {Array.from({ length: room?.capacity || 1 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label small" htmlFor="pb-name">Ім’я гостя</label>
          <input id="pb-name" className="form-control form-control-sm" required minLength={2} value={form.name} onChange={set('name')} />
        </div>
        <div className="col-md-4">
          <label className="form-label small" htmlFor="pb-phone">Телефон</label>
          <input id="pb-phone" type="tel" className="form-control form-control-sm" required placeholder="+380 67 123 45 67" value={form.phone} onChange={set('phone')} />
        </div>
        <div className="col-md-4">
          <label className="form-label small" htmlFor="pb-email">Email (необов’язково)</label>
          <input id="pb-email" type="email" className="form-control form-control-sm" value={form.email} onChange={set('email')} />
          <div className="form-text">Якщо гість зареєстрований, бронювання з’явиться в його кабінеті.</div>
        </div>
        <div className="col-12">
          <div className="form-label small mb-1">Додаткові послуги</div>
          <div className="d-flex flex-wrap gap-3">
            {Object.entries(extrasMeta).map(([key, x]) => {
              const included = x.includedIf && room?.amenities?.includes(x.includedIf);
              return (
                <div className="form-check" key={key}>
                  <input className="form-check-input" type="checkbox" id={`pb-x-${key}`} checked={included || extras.includes(key)} disabled={included} onChange={() => toggleExtra(key)} />
                  <label className="form-check-label small" htmlFor={`pb-x-${key}`}>{x.label}</label>
                </div>
              );
            })}
          </div>
        </div>
        <div className="col-6 col-md-4">
          <PromoInput
            key={formKey}
            id="pb-promo"
            promo={promo}
            setPromo={setPromo}
            error={promoError}
            setError={setPromoError}
            nights={form.checkIn && form.checkOut ? nightsBetween(form.checkIn, form.checkOut) : null}
            hasDates={Boolean(form.checkIn && form.checkOut)}
          />
        </div>
        <div className="col-6 col-md-8">
          <label className="form-label small" htmlFor="pb-note">Примітка</label>
          <input id="pb-note" className="form-control form-control-sm" maxLength={500} value={form.note} onChange={set('note')} />
        </div>
      </div>

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
        <div className="small">
          {quoteError && <span className="text-danger">{quoteError}</span>}
          {quote && !quote.available && <span className="text-danger"><i className="bi bi-x-circle me-1" />На ці дати номер зайнятий</span>}
          {quote?.available && (
            <span>
              {pluralNights(quote.nights)}: проживання {formatMoney(quote.base)}
              {quote.discount > 0 && `, знижка −${formatMoney(quote.discount)}`}
              {quote.promo && `, промокод −${formatMoney(quote.promoDiscount)}`}
              {quote.extrasTotal > 0 && `, послуги ${formatMoney(quote.extrasTotal)}`}
              {' · '}<strong>Разом {formatMoney(quote.total)}</strong>
            </span>
          )}
        </div>
        <button className="btn btn-primary btn-sm" disabled={saving || !quote?.available}>
          {saving ? 'Збереження...' : 'Створити підтверджене бронювання'}
        </button>
      </div>
    </form>
  );
}
