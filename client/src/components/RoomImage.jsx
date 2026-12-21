// Зображення номера: фото або стилізована заглушка за типом номера (також якщо фото не завантажилось).
import { useState, useEffect } from 'react';

const ICONS = { standard: 'bi-door-closed', deluxe: 'bi-gem', family: 'bi-people', suite: 'bi-star' };

export default function RoomImage({ room, src, className = '' }) {
  const url = src ?? room.image;
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [url]);

  if (url && !failed) {
    return <img src={url} alt={room.title} className={`room-image ${className}`} loading="lazy" onError={() => setFailed(true)} />;
  }
  return (
    <div className={`room-image room-image--placeholder room-image--${room.type} ${className}`} role="img" aria-label={room.title}>
      <i className={`bi ${ICONS[room.type] || 'bi-house'}`} />
      <span>№ {room.number}</span>
    </div>
  );
}
