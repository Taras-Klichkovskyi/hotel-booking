// Перевикористовувана форма пошуку за датами та кількістю гостей (Головна, Каталог).
import { useState, useEffect } from 'react';
import { todayStr, addDays } from '../utils/format.js';

export default function SearchForm({ initial = {}, onSearch, variant = 'hero' }) {
  const [form, setForm] = useState({
    checkIn: initial.checkIn || '',
    checkOut: initial.checkOut || '',
    guests: initial.guests || '',
  });
  const [error, setError] = useState('');

  useEffect(() => {
    setForm({ checkIn: initial.checkIn || '', checkOut: initial.checkOut || '', guests: initial.guests || '' });
  }, [initial.checkIn, initial.checkOut, initial.guests]);

  const set = (k) => (e) => {
    const v = e.target.value;
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === 'checkIn' && v && (!f.checkOut || f.checkOut <= v)) next.checkOut = addDays(v, 1);
      return next;
    });
  };

  const submit = (e) => {
    e.preventDefault();
    if ((form.checkIn && !form.checkOut) || (!form.checkIn && form.checkOut)) {
      setError('Вкажіть обидві дати або жодної');
      return;
    }
    if (form.checkIn && form.checkOut <= form.checkIn) {
      setError('Дата виїзду має бути пізніше за дату заїзду');
      return;
    }
    setError('');
    onSearch(form);
  };

  return (
    <form className={`search-form search-form--${variant}`} onSubmit={submit} noValidate>
      <div className="search-form__field">
        <label className="form-label" htmlFor={`${variant}-in`}>Заїзд</label>
        <input id={`${variant}-in`} type="date" className="form-control" min={todayStr()} value={form.checkIn} onChange={set('checkIn')} />
      </div>
      <div className="search-form__field">
        <label className="form-label" htmlFor={`${variant}-out`}>Виїзд</label>
        <input
          id={`${variant}-out`}
          type="date"
          className="form-control"
          min={form.checkIn ? addDays(form.checkIn, 1) : todayStr(1)}
          value={form.checkOut}
          onChange={set('checkOut')}
        />
      </div>
      <div className="search-form__field search-form__field--small">
        <label className="form-label" htmlFor={`${variant}-g`}>Гості</label>
        <select id={`${variant}-g`} className="form-select" value={form.guests} onChange={set('guests')}>
          <option value="">Будь-яка к-сть</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
      </div>
      <button type="submit" className="btn btn-warning search-form__submit">
        <i className="bi bi-search me-1" /> Знайти
      </button>
      {error && <div className="search-form__error text-danger small">{error}</div>}
    </form>
  );
}
