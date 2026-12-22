import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminStats from './AdminStats.jsx';
import AdminBookings from './AdminBookings.jsx';
import AdminRooms from './AdminRooms.jsx';
import AdminUsers from './AdminUsers.jsx';
import AdminMessages from './AdminMessages.jsx';
import AdminPromos from './AdminPromos.jsx';
import useTitle from '../../hooks/useTitle.js';

const TABS = [
  ['stats', 'Огляд', 'bi-speedometer2', AdminStats],
  ['bookings', 'Бронювання', 'bi-calendar-check', AdminBookings],
  ['rooms', 'Номери', 'bi-door-open', AdminRooms],
  ['promos', 'Промокоди', 'bi-ticket-perforated', AdminPromos],
  ['users', 'Користувачі', 'bi-people', AdminUsers],
  ['messages', 'Звернення', 'bi-envelope', AdminMessages],
];

export default function Admin() {
  useTitle('Адмінпанель');
  const [params] = useSearchParams();
  const [tab, setTab] = useState(() => (TABS.some((t) => t[0] === params.get('tab')) ? params.get('tab') : 'stats'));
  const Current = TABS.find((t) => t[0] === tab)[3];
  return (
    <div className="container py-4">
      <h1 className="h3 mb-3">Адмінпанель</h1>
      <div className="admin-layout">
        <nav className="admin-nav">
          {TABS.map(([key, label, icon]) => (
            <button key={key} className={`admin-nav__item ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>
              <i className={`bi ${icon}`} /> {label}
            </button>
          ))}
        </nav>
        <section className="admin-content">
          <Current />
        </section>
      </div>
    </div>
  );
}
