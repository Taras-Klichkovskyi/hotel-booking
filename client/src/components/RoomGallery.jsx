// Галерея фото номера з мініатюрами.
import { useState, useEffect } from 'react';
import RoomImage from './RoomImage.jsx';

export default function RoomGallery({ room }) {
  const photos = room.gallery?.length ? room.gallery : room.image ? [room.image] : [];
  const [active, setActive] = useState(0);
  useEffect(() => {
    setActive(0);
  }, [room.id]);

  return (
    <div className="gallery">
      <RoomImage room={room} src={photos[active] || ''} className="room-image--large" />
      {photos.length > 1 && (
        <div className="gallery__thumbs">
          {photos.map((p, i) => (
            <button key={p} type="button" className={`gallery__thumb ${i === active ? 'active' : ''}`} onClick={() => setActive(i)} aria-label={`Фото ${i + 1}`}>
              <RoomImage room={room} src={p} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
