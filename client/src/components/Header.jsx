import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Header() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const link = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`;

  return (
    <header className="site-header">
      <nav className="navbar navbar-expand-md navbar-dark container">
        <Link to="/" className="navbar-brand brand">
          <i className="bi bi-stars me-2" />
          Карпатська Зоря
        </Link>
        <button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-label="Меню">
          <span className="navbar-toggler-icon" />
        </button>
        <div className="collapse navbar-collapse" id="mainNav">
          <ul className="navbar-nav me-auto">
            <li className="nav-item"><NavLink to="/" end className={link}>Головна</NavLink></li>
            <li className="nav-item"><NavLink to="/rooms" className={link}>Номери</NavLink></li>
            <li className="nav-item"><NavLink to="/about" className={link}>Про готель</NavLink></li>
            <li className="nav-item"><NavLink to="/contacts" className={link}>Контакти</NavLink></li>
            {isAdmin && <li className="nav-item"><NavLink to="/admin" className={link}>Адмінпанель</NavLink></li>}
          </ul>
          <div className="header-actions">
            {user ? (
              <>
                <NavLink to="/account" className="btn btn-outline-light btn-sm">
                  <i className="bi bi-person-circle me-1" />
                  {user.name.split(' ')[0]}
                </NavLink>
                <button
                  className="btn btn-link btn-sm text-light"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                >
                  Вийти
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className="btn btn-link btn-sm text-light">Увійти</NavLink>
                <NavLink to="/register" className="btn btn-warning btn-sm">Реєстрація</NavLink>
              </>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
