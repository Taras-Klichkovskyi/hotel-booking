import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../api/client.js';
import StatusBadge from '../components/StatusBadge.jsx';
import RoomImage from '../components/RoomImage.jsx';
import RoomCard from '../components/RoomCard.jsx';
import Loader from '../components/Loader.jsx';
import Alert from '../components/Alert.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { formatDate, formatMoney, pluralNights, todayStr } from '../utils/format.js';
import useTitle from '../hooks/useTitle.js';

function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '', currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    try {
      const { user: u } = await api.updateProfile(form);
      setUser(u);
      setForm((f) => ({ ...f, currentPassword: '', newPassword: '' }));
      setMsg({ type: 'success', text: 'Дані збережено' });
    } catch (err) {
      setMsg({ type: 'danger', text: err.message });
    }
  };

  return (
    <form className="card card-body" onSubmit={save}>
      <h2 className="h5">Профіль</h2>
      {msg && <Alert type={msg.type} onClose={() => setMsg(null)}>{msg.text}</Alert>}
      <p className="small text-muted mb-2">{user.email}</p>
      <label className="form-label small" htmlFor="p-name">Ім’я</label>
      <input id="p-name" className="form-control mb-2" value={form.name} onChange={set('name')} />
      <label className="form-label small" htmlFor="p-phone">Телефон</label>
      <input id="p-phone" className="form-control mb-3" value={form.phone} onChange={set('phone')} />
      <details className="mb-3">
        <summary className="small">Змінити пароль</summary>
        <input type="password" className="form-control mt-2" placeholder="Поточний пароль" value={form.currentPassword} onChange={set('currentPassword')} />
        <input type="password" className="form-control mt-2" placeholder="Новий пароль" value={form.newPassword} onChange={set('newPassword')} />
      </details>
      <button className="btn btn-primary btn-sm">Зберегти</button>
    </form>
  );
}

export default function Account() {
  useTitle('Мій кабінет');
  const { user } = useAuth();
  const [bookings, setBookings] = useState(null);
  const [favorites, setFavorites] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('upcoming');

  useEffect(() => {
    api.myBookings().then((d) => setBookings(d.bookings)).catch((e) => setError(e.message));
  }, []);

  // Список обраних перезавантажується, коли користувач додає/прибирає номер сердечком.
  const favKey = (user.favorites || []).join(',');
  useEffect(() => {
    if (tab !== 'favorites') return;
    api.favorites().then((d) => setFavorites(d.rooms)).catch((e) => setError(e.message));
  }, [tab, favKey]);

  const cancel = async (b) => {
    if (!window.confirm(`Скасувати бронювання номера № ${b.room?.number}?`)) return;
    try {
      const { booking } = await api.cancelBooking(b.id);
      setBookings((list) => list.map((x) => (x.id === b.id ? booking : x)));
    } catch (err) {
      setError(err.message);
    }
  };

  const today = todayStr();
  const isUpcoming = (b) => ['pending', 'confirmed'].includes(b.status) && b.checkOut >= today;
  const shown = (bookings || []).filter((b) => (tab === 'upcoming' ? isUpcoming(b) : !isUpcoming(b)));
  const spent = (bookings || []).filter((b) => ['confirmed', 'completed'].includes(b.status)).reduce((s, b) => s + b.totalPrice, 0);

  return (
    <div className="container py-4">
      <h1 className="h3 mb-4">Вітаємо, {user.name}!</h1>
      <div className="account-layout">
        <div className="d-flex flex-column gap-3">
          <Profile />
          <div className="card card-body">
            <h2 className="h6">Статистика</h2>
            <div className="d-flex justify-content-between small"><span>Усього бронювань</span><strong>{bookings?.length ?? '—'}</strong></div>
            <div className="d-flex justify-content-between small"><span>Сума проживань</span><strong>{formatMoney(spent)}</strong></div>
          </div>
        </div>

        <section>
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <ul className="nav nav-pills">
              <li className="nav-item">
                <button className={`nav-link ${tab === 'upcoming' ? 'active' : ''}`} onClick={() => setTab('upcoming')}>Активні</button>
              </li>
              <li className="nav-item">
                <button className={`nav-link ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>Історія</button>
              </li>
              <li className="nav-item">
                <button className={`nav-link ${tab === 'favorites' ? 'active' : ''}`} onClick={() => setTab('favorites')}>
                  <i className="bi bi-heart me-1" />Обране{user.favorites?.length ? ` (${user.favorites.length})` : ''}
                </button>
              </li>
            </ul>
            <Link to="/rooms" className="btn btn-warning btn-sm"><i className="bi bi-plus-lg me-1" />Нове бронювання</Link>
          </div>
          <Alert onClose={() => setError('')}>{error}</Alert>
          {tab === 'favorites' ? (
            favorites === null ? (
              <Loader />
            ) : favorites.length === 0 ? (
              <EmptyState icon="bi-heart" title="Обране порожнє">
                Натисніть <i className="bi bi-heart" /> на картці номера, щоб зберегти його. <Link to="/rooms">До каталогу</Link>
              </EmptyState>
            ) : (
              <div className="room-grid room-grid--2">
                {favorites.map((r) => (
                  <RoomCard key={r.id} room={r} />
                ))}
              </div>
            )
          ) : bookings === null ? (
            <Loader />
          ) : shown.length === 0 ? (
            <EmptyState icon="bi-calendar-x" title={tab === 'upcoming' ? 'Немає активних бронювань' : 'Історія порожня'}>
              <Link to="/rooms">Знайти номер</Link>
            </EmptyState>
          ) : (
            <div className="d-flex flex-column gap-3">
              {shown.map((b) => (
                <article key={b.id} className="card booking-item">
                  {b.room && <RoomImage room={b.room} className="booking-item__img" />}
                  <div className="card-body">
                    <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap">
                      <div>
                        <h3 className="h6 mb-1">
                          {b.room ? <Link to={`/rooms/${b.room.id}`}>{b.room.title} (№ {b.room.number})</Link> : 'Номер видалено'}
                        </h3>
                        <div className="small text-muted">
                          {formatDate(b.checkIn)} — {formatDate(b.checkOut)} · {pluralNights(b.nights)} · гостей: {b.guests}
                        </div>
                        {b.code && <div className="small text-muted">Код: <span className="font-monospace">{b.code}</span></div>}
                        {(b.extras?.length > 0 || b.promoCode) && (
                          <div className="d-flex flex-wrap gap-1 mt-1">
                            {b.extras?.map((x) => (
                              <span key={x.key} className="badge text-bg-light border">{x.label}</span>
                            ))}
                            {b.promoCode && <span className="badge text-bg-success">{b.promoCode}</span>}
                          </div>
                        )}
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                    <div className="d-flex justify-content-between align-items-center mt-2">
                      <strong>{formatMoney(b.totalPrice)}</strong>
                      {b.canCancel ? (
                        <button className="btn btn-outline-danger btn-sm" onClick={() => cancel(b)}>Скасувати</button>
                      ) : (
                        isUpcoming(b) && b.checkIn >= today && <span className="small text-muted">Скасування можливе до 12:00 дня заїзду</span>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
