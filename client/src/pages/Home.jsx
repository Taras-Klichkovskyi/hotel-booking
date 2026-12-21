import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import SearchForm from '../components/SearchForm.jsx';
import RoomCard from '../components/RoomCard.jsx';
import ReviewCard from '../components/ReviewCard.jsx';
import Loader from '../components/Loader.jsx';
import useTitle from '../hooks/useTitle.js';
import { api } from '../api/client.js';
import { ROOM_TYPES, formatMoney, plural } from '../utils/format.js';
import { SERVICES } from '../utils/hotel.js';

const FEATURES = [
  ['bi-calendar-check', 'Миттєве бронювання', 'Перевірка вільних дат у реальному часі'],
  ['bi-cup-hot', 'Сніданок включено', 'У номерах категорії Делюкс і вище'],
  ['bi-percent', 'Знижки до 15%', 'Від 7 ночей −10%, від 14 ночей −15%, промокоди'],
  ['bi-x-circle', 'Безкоштовне скасування', 'Скасування в особистому кабінеті'],
];

const TYPE_ICONS = { standard: 'bi-door-closed', deluxe: 'bi-gem', family: 'bi-people', suite: 'bi-star' };

export default function Home() {
  useTitle('');
  const navigate = useNavigate();
  const [rooms, setRooms] = useState(null);
  const [allRooms, setAllRooms] = useState([]);
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    api
      .rooms({ sort: 'rating' })
      .then((d) => {
        setAllRooms(d.rooms);
        setRooms(d.rooms.slice(0, 3));
      })
      .catch(() => setRooms([]));
    api.latestReviews(3).then((d) => setReviews(d.reviews)).catch(() => {});
  }, []);

  const onSearch = (form) => {
    const p = new URLSearchParams(Object.entries(form).filter(([, v]) => v));
    navigate(`/rooms?${p}`);
  };

  const categories = Object.keys(ROOM_TYPES).map((type) => {
    const list = allRooms.filter((r) => r.type === type);
    return { type, count: list.length, from: list.length ? Math.min(...list.map((r) => r.pricePerNight)) : 0 };
  });

  return (
    <>
      <section className="hero">
        <div className="container hero__inner">
          <h1 className="hero__title">Відпочинок, який запам’ятається</h1>
          <p className="hero__subtitle">Оберіть дати, і ми покажемо вільні номери готелю «Карпатська Зоря» у центрі Львова</p>
          <SearchForm onSearch={onSearch} variant="hero" />
        </div>
      </section>

      <section className="container py-5">
        <div className="features-grid">
          {FEATURES.map(([icon, title, text]) => (
            <div key={title} className="feature">
              <i className={`bi ${icon}`} />
              <div>
                <h6 className="mb-1">{title}</h6>
                <p className="small text-muted mb-0">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container pb-5">
        <div className="section-head">
          <h2 className="h3 mb-0">Найкращі номери за відгуками</h2>
          <Link to="/rooms" className="btn btn-outline-primary btn-sm">Усі номери</Link>
        </div>
        {rooms === null ? (
          <Loader />
        ) : (
          <div className="room-grid">
            {rooms.map((r) => (
              <RoomCard key={r.id} room={r} />
            ))}
          </div>
        )}
      </section>

      {allRooms.length > 0 && (
        <section className="container pb-5">
          <h2 className="h3 mb-3">Категорії номерів</h2>
          <div className="category-grid">
            {categories.map((c) => (
              <Link key={c.type} to={`/rooms?type=${c.type}`} className={`category category--${c.type}`}>
                <i className={`bi ${TYPE_ICONS[c.type]}`} />
                <strong>{ROOM_TYPES[c.type]}</strong>
                <span>{plural(c.count, ['номер', 'номери', 'номерів'])} · від {formatMoney(c.from)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="services-band py-5">
        <div className="container">
          <div className="section-head">
            <h2 className="h3 mb-0">Послуги готелю</h2>
            <Link to="/about" className="btn btn-outline-light btn-sm">Детальніше про готель</Link>
          </div>
          <div className="services-grid">
            {SERVICES.slice(0, 3).map(([icon, title, text]) => (
              <div key={title} className="service service--dark">
                <i className={`bi ${icon}`} />
                <h3 className="h6 mt-2">{title}</h3>
                <p className="small mb-0">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {reviews.length > 0 && (
        <section className="container py-5">
          <h2 className="h3 mb-3">Що кажуть гості</h2>
          <div className="reviews">
            {reviews.map((r) => (
              <ReviewCard key={r.id} review={r} showRoom />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
