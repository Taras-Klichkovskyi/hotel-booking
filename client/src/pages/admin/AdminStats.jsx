import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import Loader from '../../components/Loader.jsx';
import Alert from '../../components/Alert.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { formatMoney, ROOM_TYPES } from '../../utils/format.js';

const MONTHS = ['січ', 'лют', 'бер', 'кві', 'тра', 'чер', 'лип', 'сер', 'вер', 'жов', 'лис', 'гру'];

// Простий стовпчиковий графік на CSS (без сторонніх бібліотек).
function BarChart({ items, valueKey, format = (v) => v }) {
  const max = Math.max(1, ...items.map((i) => i[valueKey]));
  return (
    <div className="bar-chart">
      {items.map((i) => (
        <div key={i.label} className="bar-chart__col" title={`${i.label}: ${format(i[valueKey])}`}>
          <span className="bar-chart__value">{format(i[valueKey])}</span>
          <div className="bar-chart__bar" style={{ height: `${(i[valueKey] / max) * 100}%` }} />
          <span className="bar-chart__label">{i.label}</span>
        </div>
      ))}
    </div>
  );
}

const short = (n) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));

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
    ['bi-envelope', 'Нові звернення', s.newMessages],
  ];
  const monthly = s.monthly.map((m) => ({ ...m, label: MONTHS[Number(m.month.slice(5, 7)) - 1] }));
  const byType = s.byType.map((t) => ({ ...t, label: ROOM_TYPES[t.type] }));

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
      <div className="charts-grid mt-3">
        <div className="card card-body">
          <h2 className="h6">Дохід за місяцями, грн</h2>
          <BarChart items={monthly} valueKey="revenue" format={short} />
        </div>
        <div className="card card-body">
          <h2 className="h6">Бронювання за категоріями</h2>
          <BarChart items={byType} valueKey="bookings" />
        </div>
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
