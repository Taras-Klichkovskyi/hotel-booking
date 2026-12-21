import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useTitle from '../hooks/useTitle.js';
import { api } from '../api/client.js';
import { HOTEL, SERVICES } from '../utils/hotel.js';
import { formatMoney } from '../utils/format.js';

const GALLERY = [
  ['/images/hotel/lobby.jpg', 'Лобі'],
  ['/images/hotel/restaurant.jpg', 'Ресторан'],
  ['/images/hotel/spa.jpg', 'СПА'],
  ['/images/hotel/room.jpg', 'Номер Делюкс'],
];

export default function About() {
  useTitle('Про готель');
  const [summary, setSummary] = useState(null);
  useEffect(() => {
    api.hotelSummary().then(setSummary).catch(() => {});
  }, []);

  return (
    <>
      <section className="page-hero page-hero--about">
        <div className="container">
          <h1>Про готель «{HOTEL.name}»</h1>
          <p>Бутик-готель у серці Львова з 2015 року</p>
        </div>
      </section>

      <div className="container py-5">
        <div className="about-intro">
          <div>
            <h2 className="h4">Наша історія</h2>
            <p>
              Готель розташований у відреставрованій кам’яниці XIX століття за кілька хвилин пішки від площі Ринок.
              Ми поєднали автентичну галицьку архітектуру з сучасним комфортом: тихі номери, зручні ліжка,
              швидкий інтернет і уважний персонал, який говорить українською, англійською та польською.
            </p>
            <p className="mb-0">
              Онлайн-система бронювання дозволяє перевірити вільні номери на будь-які дати, одразу побачити вартість
              і забронювати номер за хвилину, без дзвінків і передоплати.
            </p>
          </div>
          {summary && (
            <div className="about-stats">
              <div><strong>{summary.rooms}</strong><span>номерів</span></div>
              <div><strong>{summary.rating ?? '—'}</strong><span>середня оцінка</span></div>
              <div><strong>{summary.reviews}</strong><span>відгуків</span></div>
              <div><strong>від {formatMoney(summary.minPrice)}</strong><span>за ніч</span></div>
            </div>
          )}
        </div>

        <h2 className="h4 mt-5 mb-3">Послуги</h2>
        <div className="services-grid">
          {SERVICES.map(([icon, title, text]) => (
            <div key={title} className="service card card-body">
              <i className={`bi ${icon}`} />
              <h3 className="h6 mt-2">{title}</h3>
              <p className="small text-muted mb-0">{text}</p>
            </div>
          ))}
        </div>

        <h2 className="h4 mt-5 mb-3">Фотогалерея</h2>
        <div className="photo-grid">
          {GALLERY.map(([src, label]) => (
            <figure key={src} className="photo-grid__item">
              <img src={src} alt={label} loading="lazy" onError={(e) => e.currentTarget.parentElement.classList.add('photo-grid__item--empty')} />
              <figcaption>{label}</figcaption>
            </figure>
          ))}
        </div>

        <div className="cta card card-body mt-5">
          <div>
            <h2 className="h5 mb-1">Готові до подорожі?</h2>
            <p className="mb-0 text-muted">Перевірте вільні номери на ваші дати.</p>
          </div>
          <Link to="/rooms" className="btn btn-warning">Обрати номер</Link>
        </div>
      </div>
    </>
  );
}
