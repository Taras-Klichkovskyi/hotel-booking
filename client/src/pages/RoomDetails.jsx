import { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import RoomGallery from '../components/RoomGallery.jsx';
import ReviewCard from '../components/ReviewCard.jsx';
import useTitle from '../hooks/useTitle.js';
import RoomCard from '../components/RoomCard.jsx';
import AvailabilityCalendar from '../components/AvailabilityCalendar.jsx';
import FavoriteButton from '../components/FavoriteButton.jsx';
import RatingStars from '../components/RatingStars.jsx';
import Loader from '../components/Loader.jsx';
import Alert from '../components/Alert.jsx';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ROOM_TYPES, formatMoney, formatDate, todayStr, addDays, pluralNights, nightsBetween } from '../utils/format.js';

export default function RoomDetails() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();

  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');
  const [calendarKey, setCalendarKey] = useState(0);
  const [extrasMeta, setExtrasMeta] = useState({});
  const [reviews, setReviews] = useState([]);
  const [similar, setSimilar] = useState([]);
  const [form, setForm] = useState({
    checkIn: params.get('checkIn') || '',
    checkOut: params.get('checkOut') || '',
    guests: params.get('guests') || '1',
    note: '',
  });
  const [extras, setExtras] = useState([]);
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState('');
  const [promoError, setPromoError] = useState('');
  const [promoInfo, setPromoInfo] = useState(null);
  const [promoChecking, setPromoChecking] = useState(false);
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(null);
  const [review, setReview] = useState({ rating: 5, text: '' });
  const [reviewMsg, setReviewMsg] = useState(null);
  useTitle(room ? `${room.title} (№ ${room.number})` : 'Номер');

  useEffect(() => {
    setRoom(null);
    setError('');
    setSuccess(null);
    Promise.all([api.room(id), api.reviews(id)])
      .then(([r, rv]) => {
        setRoom(r.room);
        setReviews(rv.reviews);
        return api.rooms({ type: r.room.type });
      })
      .then((d) => setSimilar(d.rooms.filter((x) => x.id !== id).slice(0, 3)))
      .catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => {
    api.pricingMeta().then((d) => setExtrasMeta(d.extras)).catch(() => {});
  }, []);

  // Автоматичний розрахунок вартості та перевірка доступності при зміні дат, гостей, послуг чи промокоду.
  useEffect(() => {
    setQuote(null);
    setQuoteError('');
    if (!form.checkIn || !form.checkOut) return;
    let cancelled = false;
    api
      .quote(id, { checkIn: form.checkIn, checkOut: form.checkOut, guests: form.guests, promo, extras })
      .then((q) => !cancelled && setQuote(q))
      .catch((e) => {
        if (cancelled) return;
        if (promo) {
          // Промокод не підходить для цих дат (напр. замало ночей): показуємо причину й рахуємо без нього.
          setPromoError(e.message);
          setPromoInfo(null);
          setPromo('');
        } else setQuoteError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [id, form.checkIn, form.checkOut, form.guests, promo, extras]);

  const toggleExtra = (key) => setExtras((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));
  // Промокод перевіряється на сервері одразу, навіть якщо дати ще не обрано.
  const applyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setPromoError('');
    setPromoInfo(null);
    if (!/^[A-Z0-9_-]{3,20}$/.test(code)) {
      setPromoError('Промокод складається з латинських літер і цифр (3–20 символів)');
      return;
    }
    setPromoChecking(true);
    try {
      const nights = form.checkIn && form.checkOut ? nightsBetween(form.checkIn, form.checkOut) : undefined;
      const { promo: p } = await api.checkPromo(code, nights);
      setPromoInfo(p);
      setPromo(p.code);
      setPromoInput(p.code);
    } catch (e) {
      setPromoError(e.message);
      setPromo('');
    } finally {
      setPromoChecking(false);
    }
  };
  const removePromo = () => {
    setPromo('');
    setPromoInput('');
    setPromoInfo(null);
    setPromoError('');
  };
  const selectDates = ({ checkIn, checkOut }) => setForm((f) => ({ ...f, checkIn, checkOut }));

  const set = (k) => (e) => {
    const v = e.target.value;
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === 'checkIn' && v && (!f.checkOut || f.checkOut <= v)) next.checkOut = addDays(v, 1);
      return next;
    });
  };

  const book = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login', { state: { from: `/rooms/${id}?checkIn=${form.checkIn}&checkOut=${form.checkOut}&guests=${form.guests}` } });
      return;
    }
    setSubmitting(true);
    setQuoteError('');
    try {
      const { booking } = await api.createBooking({ roomId: id, ...form, guests: Number(form.guests), extras, promo: promo || undefined });
      setSuccess(booking);
      setCalendarKey((k) => k + 1);
    } catch (err) {
      setQuoteError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const sendReview = async (e) => {
    e.preventDefault();
    try {
      const { review: r } = await api.addReview(id, review);
      setReviews((list) => [r, ...list]);
      setReviewMsg({ type: 'success', text: 'Дякуємо за відгук!' });
      setReview({ rating: 5, text: '' });
    } catch (err) {
      setReviewMsg({ type: 'warning', text: err.message });
    }
  };

  if (error) return <div className="container py-5"><Alert>{error}</Alert><Link to="/rooms">До каталогу</Link></div>;
  if (!room) return <Loader />;

  return (
    <div className="container py-4">
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb small">
          <li className="breadcrumb-item"><Link to="/">Головна</Link></li>
          <li className="breadcrumb-item"><Link to="/rooms">Номери</Link></li>
          <li className="breadcrumb-item active">№ {room.number}</li>
        </ol>
      </nav>

      <div className="details-layout">
        <div>
          <RoomGallery room={room} />
          <div className="d-flex flex-wrap align-items-center gap-2 mt-3">
            <span className="badge text-bg-dark">{ROOM_TYPES[room.type]}</span>
            <span className="text-muted small">Поверх {room.floor} · № {room.number}</span>
            <FavoriteButton roomId={room.id} className="ms-auto favorite-btn--inline" />
          </div>
          <h1 className="h3 mt-2">{room.title}</h1>
          <RatingStars value={room.rating} count={room.reviewsCount} />
          <p className="mt-3">{room.description}</p>

          <div className="facts-grid">
            <div><i className="bi bi-people" /><span>До {room.capacity} гостей</span></div>
            <div><i className="bi bi-arrows-fullscreen" /><span>{room.area} м²</span></div>
            <div><i className="bi bi-moon" /><span>{room.beds}</span></div>
            <div><i className="bi bi-building" /><span>{room.floor} поверх</span></div>
          </div>

          <h2 className="h5 mt-4">Зручності</h2>
          <div className="amenities-list">
            {room.amenities.map((a) => (
              <span key={a}><i className="bi bi-check2 text-success me-1" />{a}</span>
            ))}
          </div>

          <h2 className="h5 mt-4">Календар цін і зайнятості</h2>
          <AvailabilityCalendar roomId={room.id} checkIn={form.checkIn} checkOut={form.checkOut} onSelect={selectDates} reloadKey={calendarKey} />
          <p className="small text-muted mt-2 mb-0">
            Ціна ночі залежить від сезону (новорічні свята +25%, літо +15%, листопад і березень −10%) та дня тижня
            (ночі з п’ятниці й суботи +10%). Від 7 ночей — знижка 10%, від 14 ночей — 15%.
          </p>
        </div>

        <aside className="booking-box card shadow-sm">
          <div className="card-body">
            <div className="mb-3">
              <span className="room-card__price fs-4">{formatMoney(room.pricePerNight)}</span>
              <span className="text-muted"> / ніч</span>
            </div>
            {isAdmin ? (
              <div className="small text-muted">
                <i className="bi bi-info-circle me-1" />
                Ви увійшли як адміністратор. Бронювання для гостя, який телефонує в готель, оформлюється в адмінпанелі.
                <Link to="/admin?tab=bookings" className="btn btn-outline-primary btn-sm w-100 mt-2">
                  <i className="bi bi-telephone-plus me-1" />Бронювання за дзвінком
                </Link>
              </div>
            ) : success ? (
              <div className="text-center py-3">
                <i className="bi bi-check-circle-fill text-success display-5" />
                <h5 className="mt-2">Бронювання створено!</h5>
                <p className="small text-muted">
                  Код бронювання: <strong className="text-body">{success.code}</strong><br />
                  {formatDate(success.checkIn)} — {formatDate(success.checkOut)}, {formatMoney(success.totalPrice)}.<br />
                  Статус: очікує підтвердження адміністратором.
                </p>
                <Link to="/account" className="btn btn-primary btn-sm">Мої бронювання</Link>
                <button className="btn btn-link btn-sm" onClick={() => setSuccess(null)}>Ще одне</button>
              </div>
            ) : (
              <form onSubmit={book}>
                <div className="row g-2">
                  <div className="col-6">
                    <label className="form-label small" htmlFor="b-in">Заїзд</label>
                    <input id="b-in" type="date" className="form-control" required min={todayStr()} value={form.checkIn} onChange={set('checkIn')} />
                  </div>
                  <div className="col-6">
                    <label className="form-label small" htmlFor="b-out">Виїзд</label>
                    <input id="b-out" type="date" className="form-control" required min={form.checkIn ? addDays(form.checkIn, 1) : todayStr(1)} value={form.checkOut} onChange={set('checkOut')} />
                  </div>
                  <div className="col-12">
                    <label className="form-label small" htmlFor="b-g">Гостей</label>
                    <select id="b-g" className="form-select" value={form.guests} onChange={set('guests')}>
                      {Array.from({ length: room.capacity }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                  {Object.keys(extrasMeta).length > 0 && (
                    <div className="col-12">
                      <div className="form-label small mb-1">Додаткові послуги</div>
                      {Object.entries(extrasMeta).map(([key, e]) => {
                        const included = e.includedIf && room.amenities.includes(e.includedIf);
                        const unit = e.per === 'guestNight' ? 'гість/ніч' : e.per === 'night' ? 'ніч' : 'раз';
                        return (
                          <div className="form-check" key={key}>
                            <input className="form-check-input" type="checkbox" id={`x-${key}`} checked={included || extras.includes(key)} disabled={included} onChange={() => toggleExtra(key)} />
                            <label className="form-check-label small d-flex justify-content-between gap-2" htmlFor={`x-${key}`}>
                              <span>{e.label}</span>
                              <span className="text-muted text-nowrap">{included ? 'входить' : `${e.price} грн/${unit}`}</span>
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div className="col-12">
                    <label className="form-label small" htmlFor="b-promo">Промокод</label>
                    <div className="input-group input-group-sm">
                      <input
                        id="b-promo"
                        className="form-control text-uppercase"
                        placeholder="Напр. WELCOME10"
                        value={promoInput}
                        onChange={(e) => {
                          setPromoInput(e.target.value);
                          setPromoError('');
                        }}
                        readOnly={Boolean(promo)}
                        aria-invalid={Boolean(promoError)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            applyPromo();
                          }
                        }}
                      />
                      {promo ? (
                        <button type="button" className="btn btn-outline-secondary" onClick={removePromo}>Прибрати</button>
                      ) : (
                        <button type="button" className="btn btn-outline-primary" onClick={applyPromo} disabled={!promoInput.trim() || promoChecking}>
                          {promoChecking ? 'Перевірка...' : 'Застосувати'}
                        </button>
                      )}
                    </div>
                    {promoError && <div className="text-danger small mt-1"><i className="bi bi-x-circle me-1" />{promoError}</div>}
                    {promo && promoInfo && (
                      <div className="text-success small mt-1">
                        <i className="bi bi-check-circle me-1" />Промокод {promoInfo.code} застосовано: −{promoInfo.percent}% від вартості проживання
                        {promoInfo.minNights ? ` (від ${promoInfo.minNights} ночей)` : ''}
                        {!form.checkOut && '. Оберіть дати, щоб побачити суму.'}
                      </div>
                    )}
                  </div>
                  <div className="col-12">
                    <label className="form-label small" htmlFor="b-note">Побажання (необов’язково)</label>
                    <textarea id="b-note" className="form-control" rows="2" value={form.note} onChange={set('note')} maxLength={500} />
                  </div>
                </div>

                {quote && (
                  <div className="quote mt-3">
                    {quote.available ? (
                      <>
                        <details className="small">
                          <summary className="d-flex justify-content-between">
                            <span>Проживання, {pluralNights(quote.nights)}</span>
                            <span>{formatMoney(quote.base)}</span>
                          </summary>
                          <ul className="quote__nights">
                            {quote.nightly.map((n) => (
                              <li key={n.date}>
                                <span>
                                  {formatDate(n.date)}
                                  {n.season && <span className="badge text-bg-light border ms-1">{n.season}</span>}
                                  {n.weekend && <span className="badge text-bg-light border ms-1">вихідні</span>}
                                </span>
                                <span>{formatMoney(n.price)}</span>
                              </li>
                            ))}
                          </ul>
                        </details>
                        {quote.discount > 0 && (
                          <div className="d-flex justify-content-between small text-success">
                            <span>Знижка за тривале проживання {Math.round(quote.longStayRate * 100)}%</span>
                            <span>−{formatMoney(quote.discount)}</span>
                          </div>
                        )}
                        {quote.promo && (
                          <div className="d-flex justify-content-between small text-success">
                            <span>Промокод {quote.promo.code} (−{quote.promo.percent}%)</span>
                            <span>−{formatMoney(quote.promoDiscount)}</span>
                          </div>
                        )}
                        {quote.extras.map((x) => (
                          <div key={x.key} className="d-flex justify-content-between small">
                            <span>{x.label}{x.qty > 1 && !x.included ? ` × ${x.qty}` : ''}</span>
                            <span>{x.included ? 'входить' : formatMoney(x.amount)}</span>
                          </div>
                        ))}
                        <div className="d-flex justify-content-between fw-bold border-top pt-2 mt-2">
                          <span>Разом</span>
                          <span>{formatMoney(quote.total)}</span>
                        </div>
                      </>
                    ) : (
                      <div className="text-danger small"><i className="bi bi-x-circle me-1" />На ці дати номер зайнятий</div>
                    )}
                  </div>
                )}
                {quoteError && <div className="text-danger small mt-2">{quoteError}</div>}

                <button type="submit" className="btn btn-warning w-100 mt-3" disabled={submitting || !quote?.available}>
                  {submitting ? 'Бронюємо...' : user ? 'Забронювати' : 'Увійти та забронювати'}
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>

      <section className="mt-5">
        <h2 className="h5">Відгуки ({reviews.length})</h2>
        {user && (
          <form className="card card-body mb-3" onSubmit={sendReview}>
            <div className="d-flex align-items-center gap-2 mb-2">
              <span className="small">Ваша оцінка:</span>
              <RatingStars value={review.rating} onChange={(rating) => setReview((r) => ({ ...r, rating }))} />
            </div>
            <textarea className="form-control mb-2" rows="2" placeholder="Поділіться враженнями" value={review.text} onChange={(e) => setReview((r) => ({ ...r, text: e.target.value }))} />
            <div className="d-flex align-items-center gap-2">
              <button className="btn btn-outline-primary btn-sm">Надіслати відгук</button>
              {reviewMsg && <span className={`small text-${reviewMsg.type}`}>{reviewMsg.text}</span>}
            </div>
          </form>
        )}
        {reviews.length === 0 ? (
          <p className="text-muted small">Відгуків ще немає.</p>
        ) : (
          <div className="reviews">
            {reviews.map((r) => (
              <ReviewCard key={r.id} review={r} />
            ))}
          </div>
        )}
      </section>

      {similar.length > 0 && (
        <section className="mt-5">
          <h2 className="h5 mb-3">Схожі номери</h2>
          <div className="room-grid">
            {similar.map((r) => (
              <RoomCard key={r.id} room={r} compact />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
