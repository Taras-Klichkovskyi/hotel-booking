import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Alert from '../components/Alert.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const user = await login(form.email, form.password);
      navigate(location.state?.from || (user.role === 'admin' ? '/admin' : '/account'), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="card auth-card shadow-sm" onSubmit={submit}>
        <div className="card-body p-4">
          <h1 className="h4 mb-3 text-center">Вхід</h1>
          <Alert>{error}</Alert>
          <div className="mb-3">
            <label className="form-label" htmlFor="l-email">Email</label>
            <input id="l-email" type="email" className="form-control" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="l-pass">Пароль</label>
            <input id="l-pass" type="password" className="form-control" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <button className="btn btn-primary w-100" disabled={loading}>{loading ? 'Вхід...' : 'Увійти'}</button>
          <p className="small text-center mt-3 mb-1">
            Немає облікового запису? <Link to="/register" state={location.state}>Зареєструватися</Link>
          </p>
          <div className="demo-hint small text-muted mt-3">
            Демо-доступ: <code>user@hotel.ua</code> / <code>user123</code> (клієнт),{' '}
            <code>admin@hotel.ua</code> / <code>admin123</code> (адміністратор)
          </div>
        </div>
      </form>
    </div>
  );
}
