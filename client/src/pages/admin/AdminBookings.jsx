import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import Loader from '../../components/Loader.jsx';
import Alert from '../../components/Alert.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Pagination from '../../components/Pagination.jsx';
import PhoneBookingForm from './PhoneBookingForm.jsx';
import { STATUS, formatDate, formatMoney } from '../../utils/format.js';

const PAGE_SIZE = 20;

// Експорт поточного (відфільтрованого) списку в CSV для Excel.
function exportCsv(list) {
  const head = ['Код', 'Гість', 'Email', 'Телефон', 'Джерело', 'Номер', 'Заїзд', 'Виїзд', 'Ночей', 'Гостей', 'Послуги', 'Промокод', 'Сума', 'Статус', 'Створено'];
  const rows = list.map((b) => [
    b.code || '',
    b.user?.name || '',
    b.user?.email || '',
    b.user?.phone || '',
    b.source === 'phone' ? 'дзвінок' : 'сайт',
    b.room?.number || '',
    b.checkIn,
    b.checkOut,
    b.nights,
    b.guests,
    (b.extras || []).map((x) => x.label).join('; '),
    b.promoCode || '',
    b.totalPrice,
    STATUS[b.status]?.label || b.status,
    b.createdAt?.slice(0, 10) || '',
  ]);
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + [head, ...rows].map((r) => r.map(esc).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `bookings-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminBookings() {
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [created, setCreated] = useState(null);

  // Пошук із затримкою 300 мс, щоб не надсилати запит на кожну літеру.
  useEffect(() => {
    const t = setTimeout(() => setQ(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    setList(null);
    setPage(1);
    api.admin.bookings(status, q).then((d) => setList(d.bookings)).catch((e) => setError(e.message));
  }, [status, q, reloadKey]);

  const pages = Math.max(1, Math.ceil((list?.length || 0) / PAGE_SIZE));
  const shown = (list || []).slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const change = async (b, next) => {
    try {
      const { booking } = await api.admin.setBookingStatus(b.id, next);
      setList((l) => l.map((x) => (x.id === b.id ? { ...x, status: booking.status } : x)));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <h2 className="h5 mb-0">Бронювання {list && <span className="text-muted small">({list.length})</span>}</h2>
        <div className="d-flex gap-2 flex-wrap">
          <input
            type="search"
            className="form-control form-control-sm"
            style={{ width: 220 }}
            placeholder="Код, гість, email, номер"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Пошук бронювань"
          />
          <select className="form-select form-select-sm w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Усі статуси</option>
            {Object.entries(STATUS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
          <button className="btn btn-primary btn-sm" onClick={() => setShowForm((v) => !v)}>
            <i className="bi bi-telephone-plus me-1" />Нове бронювання
          </button>
          <button className="btn btn-outline-secondary btn-sm" onClick={() => setReloadKey((k) => k + 1)} title="Оновити список">
            <i className="bi bi-arrow-clockwise" />
          </button>
          <button className="btn btn-outline-secondary btn-sm" onClick={() => exportCsv(list || [])} disabled={!list?.length} title="Завантажити CSV">
            <i className="bi bi-download me-1" />CSV
          </button>
        </div>
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {created && (
        <Alert type="success" onClose={() => setCreated(null)}>
          Бронювання {created.code} для гостя {created.guest?.name} створено і підтверджено.
        </Alert>
      )}
      {showForm && (
        <PhoneBookingForm
          onClose={() => setShowForm(false)}
          onCreated={(b) => {
            setCreated(b);
            setShowForm(false);
            setStatus('');
            setQuery('');
            setReloadKey((k) => k + 1);
          }}
        />
      )}
      {list === null ? (
        <Loader />
      ) : list.length === 0 ? (
        <EmptyState title="Бронювань немає" />
      ) : (
        <div className="table-responsive">
          <table className="table table-hover align-middle small">
            <thead>
              <tr>
                <th>Код</th>
                <th>Гість</th>
                <th>Номер</th>
                <th>Дати</th>
                <th>Сума</th>
                <th>Статус</th>
                <th className="text-end">Дії</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((b) => (
                <tr key={b.id}>
                  <td className="font-monospace text-nowrap">{b.code || '—'}</td>
                  <td>
                    <div>{b.user?.name || '—'}</div>
                    <div className="text-muted">{b.user?.email || b.user?.phone}</div>
                    {b.source === 'phone' && <span className="badge text-bg-light border"><i className="bi bi-telephone me-1" />за дзвінком</span>}
                  </td>
                  <td>№ {b.room?.number || '—'}</td>
                  <td>
                    {formatDate(b.checkIn)} — {formatDate(b.checkOut)}
                    {b.note && <div className="text-muted fst-italic">«{b.note}»</div>}
                  </td>
                  <td>
                    {formatMoney(b.totalPrice)}
                    {b.promoCode && <div className="text-success">{b.promoCode}</div>}
                    {b.extras?.length > 0 && <div className="text-muted" title={b.extras.map((x) => x.label).join(', ')}>+{b.extras.length} посл.</div>}
                  </td>
                  <td><StatusBadge status={b.status} /></td>
                  <td className="text-end text-nowrap">
                    {b.status === 'pending' && (
                      <button className="btn btn-success btn-sm me-1" onClick={() => change(b, 'confirmed')} title="Підтвердити">
                        <i className="bi bi-check-lg" />
                      </button>
                    )}
                    {b.status === 'confirmed' && (
                      <button className="btn btn-info btn-sm me-1" onClick={() => change(b, 'completed')} title="Завершити">
                        <i className="bi bi-flag" />
                      </button>
                    )}
                    {['pending', 'confirmed'].includes(b.status) && (
                      <button className="btn btn-outline-danger btn-sm" onClick={() => change(b, 'cancelled')} title="Скасувати">
                        <i className="bi bi-x-lg" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} pages={pages} onChange={setPage} />
        </div>
      )}
    </>
  );
}
