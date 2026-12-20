import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import Loader from '../../components/Loader.jsx';
import Alert from '../../components/Alert.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { STATUS, formatDate, formatMoney } from '../../utils/format.js';

export default function AdminBookings() {
  const [status, setStatus] = useState('');
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setList(null);
    api.admin.bookings(status).then((d) => setList(d.bookings)).catch((e) => setError(e.message));
  }, [status]);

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
        <h2 className="h5 mb-0">Бронювання</h2>
        <select className="form-select form-select-sm w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Усі статуси</option>
          {Object.entries(STATUS).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {list === null ? (
        <Loader />
      ) : list.length === 0 ? (
        <EmptyState title="Бронювань немає" />
      ) : (
        <div className="table-responsive">
          <table className="table table-hover align-middle small">
            <thead>
              <tr>
                <th>Гість</th>
                <th>Номер</th>
                <th>Дати</th>
                <th>Сума</th>
                <th>Статус</th>
                <th className="text-end">Дії</th>
              </tr>
            </thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id}>
                  <td>
                    <div>{b.user?.name || '—'}</div>
                    <div className="text-muted">{b.user?.email}</div>
                  </td>
                  <td>№ {b.room?.number || '—'}</td>
                  <td>
                    {formatDate(b.checkIn)} — {formatDate(b.checkOut)}
                    {b.note && <div className="text-muted fst-italic">«{b.note}»</div>}
                  </td>
                  <td>{formatMoney(b.totalPrice)}</td>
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
        </div>
      )}
    </>
  );
}
