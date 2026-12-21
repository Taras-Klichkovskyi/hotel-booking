// Перевикористовувана компонента картки номера.
// Використовується на сторінках: Головна, Каталог, Сторінка номера (схожі номери), Кабінет (обране),
// Адмінпанель (попередній перегляд).
import { Link } from 'react-router-dom';
import RoomImage from './RoomImage.jsx';
import RatingStars from './RatingStars.jsx';
import FavoriteButton from './FavoriteButton.jsx';
import { ROOM_TYPES, formatMoney } from '../utils/format.js';

export default function RoomCard({ room, search, compact = false, actions, favorite = true }) {
  const params = new URLSearchParams(
    Object.entries(search || {}).filter(([k, v]) => v && ['checkIn', 'checkOut', 'guests'].includes(k)),
  ).toString();
  const href = `/rooms/${room.id}${params ? `?${params}` : ''}`;

  return (
    <article className={`card room-card h-100 ${compact ? 'room-card--compact' : ''}`}>
      <Link to={href} className="room-card__media">
        <RoomImage room={room} />
        <span className="badge bg-dark room-card__type">{ROOM_TYPES[room.type]}</span>
      </Link>
      {favorite && <FavoriteButton roomId={room.id} className="room-card__fav" />}
      <div className="card-body d-flex flex-column">
        <h5 className="card-title mb-1">
          <Link to={href} className="text-reset text-decoration-none">{room.title}</Link>
        </h5>
        <RatingStars value={room.rating} count={room.reviewsCount} />
        {!compact && (
          <ul className="room-card__facts">
            <li><i className="bi bi-people" /> до {room.capacity} гостей</li>
            {room.area ? <li><i className="bi bi-arrows-fullscreen" /> {room.area} м²</li> : null}
            {room.beds ? <li><i className="bi bi-moon" /> {room.beds}</li> : null}
          </ul>
        )}
        {!compact && room.amenities?.length > 0 && (
          <div className="room-card__amenities">
            {room.amenities.slice(0, 4).map((a) => (
              <span key={a} className="badge text-bg-light border">{a}</span>
            ))}
            {room.amenities.length > 4 && <span className="badge text-bg-light border">+{room.amenities.length - 4}</span>}
          </div>
        )}
        <div className="room-card__footer mt-auto">
          <div>
            <span className="room-card__price">{formatMoney(room.pricePerNight)}</span>
            <span className="text-muted small"> / ніч</span>
          </div>
          {actions || (
            <Link to={href} className="btn btn-primary btn-sm">
              Детальніше
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
