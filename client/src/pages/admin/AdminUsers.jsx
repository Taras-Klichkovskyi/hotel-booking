import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Loader from '../../components/Loader.jsx';
import Alert from '../../components/Alert.jsx';
import { formatDate } from '../../utils/format.js';

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.admin.users().then((d) => setUsers(d.users)).catch((e) => setError(e.message));
  }, []);

  const update = async (u, patch) => {
    try {
      const { user } = await api.admin.updateUser(u.id, patch);
      setUsers((l) => l.map((x) => (x.id === u.id ? { ...x, ...user } : x)));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <h2 className="h5 mb-3">Користувачі</h2>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {users === null ? (
        <Loader />
      ) : (
        <div className="table-responsive">
          <table className="table table-hover align-middle small">
            <thead>
              <tr>
                <th>Ім’я</th>
                <th>Email / телефон</th>
                <th>Зареєстровано</th>
                <th>Бронювань</th>
                <th>Роль</th>
                <th className="text-end">Блокування</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={u.blocked ? 'table-danger' : ''}>
                  <td>{u.name}</td>
                  <td>
                    <div>{u.email}</div>
                    <div className="text-muted">{u.phone}</div>
                  </td>
                  <td>{formatDate(u.createdAt)}</td>
                  <td>{u.bookingsCount}</td>
                  <td>
                    <select className="form-select form-select-sm w-auto" value={u.role} disabled={u.id === me.id} onChange={(e) => update(u, { role: e.target.value })}>
                      <option value="user">Клієнт</option>
                      <option value="admin">Адміністратор</option>
                    </select>
                  </td>
                  <td className="text-end">
                    {u.id !== me.id && (
                      <button className={`btn btn-sm ${u.blocked ? 'btn-outline-success' : 'btn-outline-danger'}`} onClick={() => update(u, { blocked: !u.blocked })}>
                        {u.blocked ? 'Розблокувати' : 'Заблокувати'}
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
