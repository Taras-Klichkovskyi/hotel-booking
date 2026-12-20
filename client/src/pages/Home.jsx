import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import SearchForm from '../components/SearchForm.jsx';
import RoomCard from '../components/RoomCard.jsx';
import Loader from '../components/Loader.jsx';
import { api } from '../api/client.js';

const FEATURES = [
  ['bi-calendar-check', 'Миттєве бронювання', 'Перевірка вільних дат у реальному часі'],
  ['bi-cup-hot', 'Сніданок включено', 'У номерах категорії Делюкс і вище'],
  ['bi-percent', 'Знижка 10%', 'При проживанні від 7 ночей'],
  ['bi-x-circle', 'Безкоштовне скасування', 'Скасування в особистому кабінеті'],
];

export default function Home() {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState(null);

  useEffect(() => {
    api.rooms({ sort: 'rating' }).then((d) => setRooms(d.rooms.slice(0, 3))).catch(() => setRooms([]));
  }, []);

  const onSearch = (form) => {
    const p = new URLSearchParams(Object.entries(form).filter(([, v]) => v));
    navigate(`/rooms?${p}`);
  };

  return (
    <>
      <section className="hero">
        <div className="container hero__inner">
          <h1 className="hero__title">Відпочинок, який запам’ятається</h1>
          <p className="hero__subtitle">Оберіть дати, і ми покажемо вільні номери готелю «Карпатська Зоря»</p>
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
    </>
  );
}
