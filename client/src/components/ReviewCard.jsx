// Картка відгуку (Сторінка номера, Головна).
import { Link } from 'react-router-dom';
import RatingStars from './RatingStars.jsx';
import { formatDate } from '../utils/format.js';

export default function ReviewCard({ review, showRoom = false }) {
  return (
    <figure className="review card card-body mb-0">
      <div className="d-flex justify-content-between align-items-start gap-2">
        <div className="d-flex align-items-center gap-2">
          <span className="avatar">{review.userName?.[0] || 'Г'}</span>
          <div>
            <strong className="d-block">{review.userName}</strong>
            <span className="small text-muted">{formatDate(review.createdAt)}</span>
          </div>
        </div>
        <RatingStars value={review.rating} />
      </div>
      {review.text && <blockquote className="mb-0 mt-2">{review.text}</blockquote>}
      {showRoom && review.room && (
        <figcaption className="small mt-2">
          <Link to={`/rooms/${review.room.id}`}>{review.room.title}</Link>
        </figcaption>
      )}
    </figure>
  );
}
