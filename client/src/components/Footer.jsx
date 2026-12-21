import { Link } from 'react-router-dom';
import { HOTEL } from '../utils/hotel.js';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <h6><i className="bi bi-stars me-1 text-warning" />Готель «{HOTEL.name}»</h6>
          <p className="small mb-0">{HOTEL.address}</p>
          <p className="small mb-0">Заїзд з {HOTEL.checkIn}, виїзд до {HOTEL.checkOut}</p>
        </div>
        <div>
          <h6>Навігація</h6>
          <ul className="footer-links">
            <li><Link to="/rooms">Номери і ціни</Link></li>
            <li><Link to="/about">Про готель</Link></li>
            <li><Link to="/contacts">Контакти і FAQ</Link></li>
            <li><Link to="/account">Мій кабінет</Link></li>
          </ul>
        </div>
        <div>
          <h6>Контакти</h6>
          <p className="small mb-0"><i className="bi bi-telephone me-1" />{HOTEL.phone}</p>
          <p className="small mb-0"><i className="bi bi-envelope me-1" />{HOTEL.email}</p>
          <p className="small mb-0 mt-2">Від 7 ночей — знижка 10%, від 14 ночей — 15%.</p>
        </div>
      </div>
      <p className="text-center small mt-3 mb-0 opacity-75">© {new Date().getFullYear()} Курсова робота «Веб-орієнтована система бронювання готелю»</p>
    </footer>
  );
}
