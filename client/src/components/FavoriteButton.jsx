// Кнопка «В обране» (сердечко). Для гостя веде на сторінку входу.
import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function FavoriteButton({ roomId, className = '' }) {
  const { user, isFavorite, toggleFavorite } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const active = isFavorite(roomId);

  const click = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    setBusy(true);
    try {
      await toggleFavorite(roomId);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className={`favorite-btn ${active ? 'favorite-btn--active' : ''} ${className}`}
      onClick={click}
      disabled={busy}
      aria-pressed={active}
      title={active ? 'Прибрати з обраного' : 'Додати в обране'}
    >
      <i className={`bi ${active ? 'bi-heart-fill' : 'bi-heart'}`} />
    </button>
  );
}
