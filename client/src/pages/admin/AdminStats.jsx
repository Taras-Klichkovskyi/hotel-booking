import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import Loader from '../../components/Loader.jsx';
import Alert from '../../components/Alert.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { formatMoney } from '../../utils/format.js';

export default function AdminStats() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.admin.stats().then(setS).catch((e) => setError(e.message));
  }, []);
  if (error) return <Alert>{error}</Alert>;
  if (!s) return <Loader />;

  const tiles = [
    ['bi-cash-stack', 'Дохід (підтв. + заверш.)', formatMoney(s.revenue)],
    ['bi-pie-chart', 'Завантаженість сьогодні', `${s.occupancyRate}%`],
    ['bi-door-open', 'Зайнято номерів зараз', `${s.occupiedNow} з ${s.activeRooms}`],
    ['bi-box-arrow-in-right', 'Майбутні заїзди', s.upcomingCheckIns],
    ['bi-calendar3', 'Усього бронювань', s.bookings],
    ['bi-people', 'Користувачів', s.users],
  ];
  return (
    <>
      <div className="stats-grid">
        {tiles.map(([icon, label, value]) => (
          <div key={label} className="stat-tile card card-body">
            <i className={`bi ${icon}`} />
            <div className="stat-tile__value">{value}</div>
            <div className="stat-tile__label">{label}</div>
          </div>
        ))}
      </div>
      <div className="card card-body mt-3">
        <h2 className="h6">Бронювання за статусами</h2>
        <div className="d-flex flex-wrap gap-3">
          {Object.entries(s.byStatus).map(([status, n]) => (
            <span key={status} className="d-flex align-items-center gap-1">
              <StatusBadge status={status} /> <strong>{n}</strong>
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
