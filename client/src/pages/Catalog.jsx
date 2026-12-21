import { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import SearchForm from '../components/SearchForm.jsx';
import RoomCard from '../components/RoomCard.jsx';
import Loader from '../components/Loader.jsx';
import Alert from '../components/Alert.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Pagination from '../components/Pagination.jsx';
import { api } from '../api/client.js';
import { ROOM_TYPES, formatDate, nightsBetween, pluralNights, plural } from '../utils/format.js';
import useTitle from '../hooks/useTitle.js';

// Усі параметри фільтрації зберігаються в адресному рядку (?type=...&amenities=...),
// тож результати пошуку можна оновити, додати в закладки або надіслати посиланням.
const KEYS = ['checkIn', 'checkOut', 'guests', 'type', 'minPrice', 'maxPrice', 'minArea', 'floor', 'amenities', 'minRating', 'q', 'sort', 'page'];
const PAGE_SIZE = 9;

const splitList = (v) => (v ? v.split(',').filter(Boolean) : []);

// Група чекбоксів, значення якої — список через кому в URL.
function CheckList({ name, options, value, onChange }) {
  const selected = splitList(value);
  const toggle = (key) => {
    const next = selected.includes(key) ? selected.filter((x) => x !== key) : [...selected, key];
    onChange(next.join(','));
  };
  return (
    <div className="filter-checks">
      {options.map((o) => (
        <div className="form-check" key={o.value}>
          <input className="form-check-input" type="checkbox" id={`${name}-${o.value}`} checked={selected.includes(String(o.value))} onChange={() => toggle(String(o.value))} />
          <label className="form-check-label small" htmlFor={`${name}-${o.value}`}>
            {o.label}
            {o.count != null && <span className="text-muted"> ({o.count})</span>}
          </label>
        </div>
      ))}
    </div>
  );
}

export default function Catalog() {
  useTitle('Номери і ціни');
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => Object.fromEntries(KEYS.map((k) => [k, params.get(k) || ''])), [params]);
  const [data, setData] = useState(null);
  const [meta, setMeta] = useState({ amenities: [], floors: [] });
  const [showAllAmenities, setShowAllAmenities] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.filterMeta().then(setMeta).catch(() => {});
  }, []);

  useEffect(() => {
    setData(null);
    setError('');
    api
      .rooms({ ...filters, limit: PAGE_SIZE })
      .then(setData)
      .catch((e) => {
        setError(e.message);
        setData({ rooms: [], total: 0, page: 1, pages: 1 });
      });
  }, [filters]);

  // Будь-яка зміна фільтрів повертає на першу сторінку.
  const update = (patch) => {
    const next = { ...filters, page: '', ...patch };
    setParams(Object.fromEntries(Object.entries(next).filter(([, v]) => v)));
  };
  const goPage = (page) => {
    update({ page: page > 1 ? String(page) : '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const nights = nightsBetween(filters.checkIn, filters.checkOut);
  const activeCount = ['type', 'minPrice', 'maxPrice', 'minArea', 'floor', 'amenities', 'minRating', 'q'].filter((k) => filters[k]).length;
  const amenityOptions = meta.amenities.map((a) => ({ value: a.name, label: a.name, count: a.count }));
  const visibleAmenities = showAllAmenities ? amenityOptions : amenityOptions.slice(0, 8);

  return (
    <div className="container py-4">
      <h1 className="h3 mb-3">Номери</h1>
      <div className="search-panel mb-4">
        <SearchForm initial={filters} onSearch={update} variant="inline" />
      </div>

      <div className="catalog-layout">
        <aside className="filters card card-body">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="mb-0"><i className="bi bi-funnel me-1" />Фільтри</h6>
            {activeCount > 0 && <span className="badge text-bg-warning">{activeCount}</span>}
          </div>

          <label className="form-label small" htmlFor="f-q">Пошук</label>
          <input
            id="f-q"
            key={filters.q}
            className="form-control form-control-sm mb-3"
            placeholder="Напр. джакузі"
            defaultValue={filters.q}
            onKeyDown={(e) => e.key === 'Enter' && update({ q: e.currentTarget.value.trim() })}
            onBlur={(e) => e.currentTarget.value.trim() !== filters.q && update({ q: e.currentTarget.value.trim() })}
          />

          <div className="form-label small">Тип номера</div>
          <CheckList name="type" options={Object.entries(ROOM_TYPES).map(([value, label]) => ({ value, label }))} value={filters.type} onChange={(type) => update({ type })} />

          <label className="form-label small mt-3">Ціна за ніч, грн</label>
          <div className="d-flex gap-2 mb-3">
            <input type="number" min="0" step="100" className="form-control form-control-sm" placeholder={meta.minPrice ? `від ${meta.minPrice}` : 'від'} value={filters.minPrice} onChange={(e) => update({ minPrice: e.target.value })} aria-label="Мінімальна ціна" />
            <input type="number" min="0" step="100" className="form-control form-control-sm" placeholder={meta.maxPrice ? `до ${meta.maxPrice}` : 'до'} value={filters.maxPrice} onChange={(e) => update({ maxPrice: e.target.value })} aria-label="Максимальна ціна" />
          </div>

          <label className="form-label small" htmlFor="f-area">Площа від, м²</label>
          <select id="f-area" className="form-select form-select-sm mb-3" value={filters.minArea} onChange={(e) => update({ minArea: e.target.value })}>
            <option value="">Будь-яка</option>
            {[20, 25, 30, 40, 50].map((a) => (
              <option key={a} value={a}>від {a} м²</option>
            ))}
          </select>

          <label className="form-label small" htmlFor="f-rating">Рейтинг гостей</label>
          <select id="f-rating" className="form-select form-select-sm mb-3" value={filters.minRating} onChange={(e) => update({ minRating: e.target.value })}>
            <option value="">Будь-який</option>
            <option value="4.5">4,5 і вище</option>
            <option value="4">4 і вище</option>
            <option value="3.5">3,5 і вище</option>
          </select>

          {meta.floors.length > 0 && (
            <>
              <div className="form-label small">Поверх</div>
              <div className="floor-chips mb-3">
                {meta.floors.map((f) => {
                  const on = splitList(filters.floor).includes(String(f));
                  return (
                    <button
                      key={f}
                      type="button"
                      className={`btn btn-sm ${on ? 'btn-primary' : 'btn-outline-secondary'}`}
                      onClick={() => {
                        const cur = splitList(filters.floor);
                        update({ floor: (on ? cur.filter((x) => x !== String(f)) : [...cur, String(f)]).join(',') });
                      }}
                    >
                      {f}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {amenityOptions.length > 0 && (
            <>
              <div className="form-label small">Зручності (усі обрані)</div>
              <CheckList name="am" options={visibleAmenities} value={filters.amenities} onChange={(amenities) => update({ amenities })} />
              {amenityOptions.length > 8 && (
                <button type="button" className="btn btn-link btn-sm p-0 mb-2 align-self-start" onClick={() => setShowAllAmenities((v) => !v)}>
                  {showAllAmenities ? 'Згорнути' : `Показати всі (${amenityOptions.length})`}
                </button>
              )}
            </>
          )}

          <button className="btn btn-outline-secondary btn-sm mt-2" onClick={() => setParams({})}>Скинути все</button>
        </aside>

        <section>
          {filters.checkIn && filters.checkOut && (
            <p className="text-muted">
              Вільні номери з <strong>{formatDate(filters.checkIn)}</strong> по <strong>{formatDate(filters.checkOut)}</strong> ({pluralNights(nights)})
            </p>
          )}
          <Alert>{error}</Alert>
          {data === null ? (
            <Loader />
          ) : data.total === 0 ? (
            <EmptyState icon="bi-search" title="Нічого не знайдено">Спробуйте змінити дати або фільтри.</EmptyState>
          ) : (
            <>
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                <p className="small text-muted mb-0">Знайдено {plural(data.total, ['номер', 'номери', 'номерів'])}</p>
                <div className="d-flex align-items-center gap-2">
                  <label className="small text-muted text-nowrap" htmlFor="f-sort">Сортувати:</label>
                  <select id="f-sort" className="form-select form-select-sm" value={filters.sort || 'price-asc'} onChange={(e) => update({ sort: e.target.value })}>
                    <option value="price-asc">Спочатку дешевші</option>
                    <option value="price-desc">Спочатку дорожчі</option>
                    <option value="rating">За рейтингом</option>
                    <option value="capacity">За місткістю</option>
                    <option value="area">За площею</option>
                  </select>
                </div>
              </div>
              <div className="room-grid">
                {data.rooms.map((r) => (
                  <RoomCard key={r.id} room={r} search={filters} />
                ))}
              </div>
              <Pagination page={data.page} pages={data.pages} onChange={goPage} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
