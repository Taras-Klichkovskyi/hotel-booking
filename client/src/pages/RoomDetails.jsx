import { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import RoomImage from '../components/RoomImage.jsx';
import RoomCard from '../components/RoomCard.jsx';
import RatingStars from '../components/RatingStars.jsx';
import Loader from '../components/Loader.jsx';
import Alert from '../components/Alert.jsx';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ROOM_TYPES, formatMoney, formatDate, todayStr, addDays, pluralNights } from '../utils/format.js';

export default function RoomDetails() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [similar, setSimilar] = useState([]);
  const [form, setForm] = useState({
    checkIn: params.get('checkIn') || '',
    checkOut: params.get('checkOut') || '',
    guests: params.get('guests') || '1',
    note: '',
  });
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(null);
  const [review, setReview] = useState({ rating: 5, text: '' });
  const [reviewMsg, setReviewMsg] = useState(null);

  useEffect(() => {
    setRoom(null);
    setError('');
    setSuccess(null);
    Promise.all([api.room(id), api.roomBusy(id), api.reviews(id)])
      .then(([r, b, rv]) => {
        setRoom(r.room);
        setBusy(b.busy);
        setReviews(rv.reviews);
        return api.rooms({ type: r.room.type });
      })
      .then((d) => setSimilar(d.rooms.filter((x) => x.id !== id).slice(0, 3)))
      .catch((e) => setError(e.message));
  }, [id]);

  // Автоматичний розрахунок вартості та перевірка доступності при зміні дат.
  useEffect(() => {
    setQuote(null);
    setQuoteError('');
    if (!form.checkIn || !form.checkOut) return;
    api
      .quote(id, form.checkIn, form.checkOut)
      .then(setQuote)
      .catch((e) => setQuoteError(e.message));
  }, [id, form.checkIn, form.checkOut]);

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
      const { booking } = await api.createBooking({ roomId: id, ...form, guests: Number(form.guests) });
      setSuccess(booking);
      setBusy((b) => [...b, { checkIn: booking.checkIn, checkOut: booking.checkOut }].sort((a, c) => a.checkIn.localeCompare(c.checkIn)));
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
          <RoomImage room={room} className="room-image--large" />
          <div className="d-flex flex-wrap align-items-center gap-2 mt-3">
            <span className="badge text-bg-dark">{ROOM_TYPES[room.type]}</span>
            <span className="text-muted small">Поверх {room.floor} · № {room.number}</span>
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

          <h2 className="h5 mt-4">Зайняті дати</h2>
          {busy.length === 0 ? (
            <p className="text-muted small">Номер вільний на всі найближчі дати.</p>
          ) : (
            <div className="busy-list">
              {busy.map((b) => (
                <span key={b.checkIn + b.checkOut} className="badge text-bg-light border">
                  {formatDate(b.checkIn)} — {formatDate(b.checkOut)}
                </span>
              ))}
            </div>
          )}
        </div>

        <aside className="booking-box card shadow-sm">
          <div className="card-body">
            <div className="mb-3">
              <span className="room-card__price fs-4">{formatMoney(room.pricePerNight)}</span>
              <span className="text-muted"> / ніч</span>
            </div>
            {success ? (
              <div className="text-center py-3">
                <i className="bi bi-check-circle-fill text-success display-5" />
                <h5 className="mt-2">Бронювання створено!</h5>
                <p className="small text-muted">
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
                  <div className="col-12">
                    <label className="form-label small" htmlFor="b-note">Побажання (необов’язково)</label>
                    <textarea id="b-note" className="form-control" rows="2" value={form.note} onChange={set('note')} maxLength={500} />
                  </div>
                </div>

                {quote && (
                  <div className="quote mt-3">
                    {quote.available ? (
                      <>
                        <div className="d-flex justify-content-between small">
                          <span>{formatMoney(room.pricePerNight)} × {pluralNights(quote.nights)}</span>
                          <span>{formatMoney(quote.base)}</span>
                        </div>
                        {quote.discount > 0 && (
                          <div className="d-flex justify-content-between small text-success">
                            <span>Знижка 10%</span>
                            <span>−{formatMoney(quote.discount)}</span>
                          </div>
                        )}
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
              <div key={r.id} className="review card card-body">
                <div className="d-flex justify-content-between">
                  <strong>{r.userName}</strong>
                  <span className="small text-muted">{formatDate(r.createdAt)}</span>
                </div>
                <RatingStars value={r.rating} />
                {r.text && <p className="mb-0 mt-1">{r.text}</p>}
              </div>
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
