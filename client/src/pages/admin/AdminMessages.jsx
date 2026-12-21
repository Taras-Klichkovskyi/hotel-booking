import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import Loader from '../../components/Loader.jsx';
import Alert from '../../components/Alert.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { formatDate } from '../../utils/format.js';

export default function AdminMessages() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.admin.messages().then((d) => setList(d.messages)).catch((e) => setError(e.message));
  }, []);

  const setStatus = async (m, status) => {
    try {
      const { message } = await api.admin.setMessageStatus(m.id, status);
      setList((l) => l.map((x) => (x.id === m.id ? message : x)));
    } catch (e) {
      setError(e.message);
    }
  };

  const remove = async (m) => {
    if (!window.confirm(`Видалити звернення від ${m.name}?`)) return;
    try {
      await api.admin.deleteMessage(m.id);
      setList((l) => l.filter((x) => x.id !== m.id));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <h2 className="h5 mb-3">Звернення з форми «Контакти»</h2>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {list === null ? (
        <Loader />
      ) : list.length === 0 ? (
        <EmptyState icon="bi-envelope-open" title="Звернень немає" />
      ) : (
        <div className="d-flex flex-column gap-2">
          {list.map((m) => (
            <article key={m.id} className={`message-item ${m.status === 'new' ? 'message-item--new' : ''}`}>
              <div className="d-flex justify-content-between flex-wrap gap-2">
                <div>
                  <strong>{m.name}</strong>{' '}
                  <a href={`mailto:${m.email}`} className="small">{m.email}</a>
                  {m.phone && <span className="small text-muted"> · {m.phone}</span>}
                </div>
                <span className="small text-muted">{formatDate(m.createdAt)}</span>
              </div>
              <p className="mb-2 mt-1">{m.text}</p>
              <div className="d-flex gap-2">
                {m.status === 'new' ? (
                  <button className="btn btn-success btn-sm" onClick={() => setStatus(m, 'answered')}><i className="bi bi-check2 me-1" />Позначити як оброблене</button>
                ) : (
                  <span className="badge text-bg-light border align-self-center">Оброблено</span>
                )}
                <button className="btn btn-outline-danger btn-sm" onClick={() => remove(m)} title="Видалити"><i className="bi bi-trash" /></button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
