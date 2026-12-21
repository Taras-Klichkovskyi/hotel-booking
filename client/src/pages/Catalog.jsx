import { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import SearchForm from '../components/SearchForm.jsx';
import RoomCard from '../components/RoomCard.jsx';
import Loader from '../components/Loader.jsx';
import Alert from '../components/Alert.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { api } from '../api/client.js';
import { ROOM_TYPES, formatDate, nightsBetween, pluralNights } from '../utils/format.js';
import useTitle from '../hooks/useTitle.js';

const KEYS = ['checkIn', 'checkOut', 'guests', 'type', 'minPrice', 'maxPrice', 'q', 'sort'];

export default function Catalog() {
  useTitle('Номери і ціни');
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => Object.fromEntries(KEYS.map((k) => [k, params.get(k) || ''])), [params]);
  const [rooms, setRooms] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setRooms(null);
    setError('');
    api
      .rooms(filters)
      .then((d) => setRooms(d.rooms))
      .catch((e) => {
        setError(e.message);
        setRooms([]);
      });
  }, [filters]);

  const update = (patch) => {
    const next = { ...filters, ...patch };
    setParams(Object.fromEntries(Object.entries(next).filter(([, v]) => v)));
  };

  const nights = nightsBetween(filters.checkIn, filters.checkOut);

  return (
    <div className="container py-4">
      <h1 className="h3 mb-3">Номери</h1>
      <div className="search-panel mb-4">
        <SearchForm initial={filters} onSearch={update} variant="inline" />
      </div>

      <div className="catalog-layout">
        <aside className="filters card card-body">
          <h6 className="mb-3"><i className="bi bi-funnel me-1" />Фільтри</h6>
          <label className="form-label small" htmlFor="f-q">Пошук</label>
          <input
            id="f-q"
            className="form-control form-control-sm mb-3"
            placeholder="Напр. джакузі"
            defaultValue={filters.q}
            onKeyDown={(e) => e.key === 'Enter' && update({ q: e.currentTarget.value })}
            onBlur={(e) => e.currentTarget.value !== filters.q && update({ q: e.currentTarget.value })}
          />
          <label className="form-label small" htmlFor="f-type">Тип номера</label>
          <select id="f-type" className="form-select form-select-sm mb-3" value={filters.type} onChange={(e) => update({ type: e.target.value })}>
            <option value="">Усі типи</option>
            {Object.entries(ROOM_TYPES).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <label className="form-label small">Ціна за ніч, грн</label>
          <div className="d-flex gap-2 mb-3">
            <input type="number" min="0" className="form-control form-control-sm" placeholder="від" value={filters.minPrice} onChange={(e) => update({ minPrice: e.target.value })} />
            <input type="number" min="0" className="form-control form-control-sm" placeholder="до" value={filters.maxPrice} onChange={(e) => update({ maxPrice: e.target.value })} />
          </div>
          <label className="form-label small" htmlFor="f-sort">Сортування</label>
          <select id="f-sort" className="form-select form-select-sm mb-3" value={filters.sort || 'price-asc'} onChange={(e) => update({ sort: e.target.value })}>
            <option value="price-asc">Спочатку дешевші</option>
            <option value="price-desc">Спочатку дорожчі</option>
            <option value="rating">За рейтингом</option>
            <option value="capacity">За місткістю</option>
          </select>
          <button className="btn btn-outline-secondary btn-sm" onClick={() => setParams({})}>Скинути все</button>
        </aside>

        <section>
          {filters.checkIn && filters.checkOut && (
            <p className="text-muted">
              Вільні номери з <strong>{formatDate(filters.checkIn)}</strong> по <strong>{formatDate(filters.checkOut)}</strong> ({pluralNights(nights)})
            </p>
          )}
          <Alert>{error}</Alert>
          {rooms === null ? (
            <Loader />
          ) : rooms.length === 0 ? (
            <EmptyState icon="bi-search" title="Нічого не знайдено">Спробуйте змінити дати або фільтри.</EmptyState>
          ) : (
            <>
              <p className="small text-muted">Знайдено: {rooms.length}</p>
              <div className="room-grid">
                {rooms.map((r) => (
                  <RoomCard key={r.id} room={r} search={filters} />
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
