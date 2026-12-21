import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Alert from '../components/Alert.jsx';
import useTitle from '../hooks/useTitle.js';

export default function Register() {
  useTitle('Реєстрація');
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      setError('Паролі не збігаються');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { confirm, ...data } = form;
      await register(data);
      navigate(location.state?.from || '/account', { replace: true });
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
          <h1 className="h4 mb-3 text-center">Реєстрація</h1>
          <Alert>{error}</Alert>
          <div className="mb-3">
            <label className="form-label" htmlFor="r-name">Ім’я та прізвище</label>
            <input id="r-name" className="form-control" required value={form.name} onChange={set('name')} />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="r-email">Email</label>
            <input id="r-email" type="email" className="form-control" required value={form.email} onChange={set('email')} />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="r-phone">Телефон</label>
            <input id="r-phone" type="tel" className="form-control" placeholder="+380..." value={form.phone} onChange={set('phone')} />
          </div>
          <div className="row g-2 mb-3">
            <div className="col-sm-6">
              <label className="form-label" htmlFor="r-pass">Пароль</label>
              <input id="r-pass" type="password" className="form-control" required minLength={6} value={form.password} onChange={set('password')} />
            </div>
            <div className="col-sm-6">
              <label className="form-label" htmlFor="r-conf">Повторіть пароль</label>
              <input id="r-conf" type="password" className="form-control" required minLength={6} value={form.confirm} onChange={set('confirm')} />
            </div>
          </div>
          <button className="btn btn-primary w-100" disabled={loading}>{loading ? 'Реєстрація...' : 'Зареєструватися'}</button>
          <p className="small text-center mt-3 mb-0">
            Вже є обліковий запис? <Link to="/login" state={location.state}>Увійти</Link>
          </p>
        </div>
      </form>
    </div>
  );
}
