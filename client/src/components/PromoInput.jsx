// Поле промокоду з перевіркою на сервері (сторінка номера, адмінпанель → бронювання за дзвінком).
// Код перевіряється одразу після «Застосувати», навіть якщо дати ще не обрано.
// promo / setPromo — застосований код (стан батьківської форми), error / setError — повідомлення про помилку.
import { useState } from 'react';
import { api } from '../api/client.js';

export default function PromoInput({ id = 'promo', promo, setPromo, error, setError, nights, hasDates = true }) {
  const [input, setInput] = useState(promo || '');
  const [info, setInfo] = useState(null);
  const [checking, setChecking] = useState(false);

  const apply = async () => {
    const code = input.trim().toUpperCase();
    if (!code) return;
    setError('');
    setInfo(null);
    if (!/^[A-Z0-9_-]{3,20}$/.test(code)) {
      setError('Промокод складається з латинських літер і цифр (3–20 символів)');
      setPromo('');
      return;
    }
    setChecking(true);
    try {
      const { promo: p } = await api.checkPromo(code, nights || undefined);
      setInfo(p);
      setInput(p.code);
      setPromo(p.code);
    } catch (e) {
      setError(e.message);
      setPromo('');
    } finally {
      setChecking(false);
    }
  };

  const remove = () => {
    setPromo('');
    setInput('');
    setInfo(null);
    setError('');
  };

  return (
    <>
      <label className="form-label small" htmlFor={id}>Промокод</label>
      <div className="input-group input-group-sm">
        <input
          id={id}
          className={`form-control text-uppercase ${error ? 'is-invalid' : ''}`}
          placeholder="Напр. WELCOME10"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError('');
          }}
          readOnly={Boolean(promo)}
          aria-invalid={Boolean(error)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              apply();
            }
          }}
        />
        {promo ? (
          <button type="button" className="btn btn-outline-secondary" onClick={remove}>Прибрати</button>
        ) : (
          <button type="button" className="btn btn-outline-primary" onClick={apply} disabled={!input.trim() || checking}>
            {checking ? 'Перевірка...' : 'Застосувати'}
          </button>
        )}
      </div>
      {error && <div className="text-danger small mt-1"><i className="bi bi-x-circle me-1" />{error}</div>}
      {promo && info && (
        <div className="text-success small mt-1">
          <i className="bi bi-check-circle me-1" />Промокод {info.code} застосовано: −{info.percent}% від вартості проживання
          {info.minNights ? ` (від ${info.minNights} ночей)` : ''}
          {!hasDates && '. Оберіть дати, щоб побачити суму.'}
        </div>
      )}
    </>
  );
}
