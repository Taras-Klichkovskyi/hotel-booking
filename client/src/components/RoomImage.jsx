// Зображення номера: фото за посиланням або стилізована заглушка за типом номера.
const ICONS = { standard: 'bi-door-closed', deluxe: 'bi-gem', family: 'bi-people', suite: 'bi-star' };

export default function RoomImage({ room, className = '' }) {
  if (room.image) {
    return <img src={room.image} alt={room.title} className={`room-image ${className}`} loading="lazy" />;
  }
  return (
    <div className={`room-image room-image--placeholder room-image--${room.type} ${className}`} role="img" aria-label={room.title}>
      <i className={`bi ${ICONS[room.type] || 'bi-house'}`} />
      <span>№ {room.number}</span>
    </div>
  );
}
