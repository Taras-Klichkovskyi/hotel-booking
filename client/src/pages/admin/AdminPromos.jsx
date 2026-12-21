import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import Loader from '../../components/Loader.jsx';
import Alert from '../../components/Alert.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { formatDate, todayStr } from '../../utils/format.js';

const EMPTY = { code: '', percent: 10, description: '', validFrom: '', validTo: '', maxUses: '', minNights: '', active: true };

// Стан промокоду для відображення: активний, вичерпаний, прострочений тощо.
function promoState(p) {
  const today = todayStr();
  if (!p.active) return ['вимкнено', 'secondary'];
  if (p.validTo && today > p.validTo) return ['минув термін', 'secondary'];
  if (p.validFrom && today < p.validFrom) return ['ще не діє', 'info'];
  if (p.maxUses && p.uses >= p.maxUses) return ['ліміт вичерпано', 'warning'];
  return ['діє', 'success'];
}

export default function AdminPromos() {
  const [list, setList] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.admin.promos().then((d) => setList(d.promos)).catch((e) => setError(e.message));
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const edit = (p) => {
    setEditId(p.id);
    setForm({ ...EMPTY, ...p, validFrom: p.validFrom || '', validTo: p.validTo || '', maxUses: p.maxUses || '', minNights: p.minNights || '' });
    setMsg('');
  };
  const reset = () => {
    setEditId(null);
    setForm(EMPTY);
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    const data = { ...form, percent: Number(form.percent) };
    try {
      if (editId) {
        const { promo } = await api.admin.updatePromo(editId, data);
        setList((l) => l.map((x) => (x.id === editId ? promo : x)));
        setMsg(`Промокод ${promo.code} оновлено`);
      } else {
        const { promo } = await api.admin.createPromo(data);
        setList((l) => [...l, promo].sort((a, b) => a.code.localeCompare(b.code)));
        setMsg(`Промокод ${promo.code} створено`);
      }
      reset();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggle = async (p) => {
    try {
      const { promo } = await api.admin.updatePromo(p.id, { active: !p.active });
      setList((l) => l.map((x) => (x.id === p.id ? promo : x)));
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Видалити промокод ${p.code}?`)) return;
    try {
      await api.admin.deletePromo(p.id);
      setList((l) => l.filter((x) => x.id !== p.id));
      if (editId === p.id) reset();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <h2 className="h5 mb-3">Промокоди</h2>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {msg && <Alert type="success" onClose={() => setMsg('')}>{msg}</Alert>}

      <form className="card card-body mb-3" onSubmit={save}>
        <h3 className="h6">{editId ? `Редагування ${form.code}` : 'Новий промокод'}</h3>
        <div className="row g-2">
          <div className="col-sm-4">
            <label className="form-label small" htmlFor="pr-code">Код</label>
            <input id="pr-code" className="form-control form-control-sm text-uppercase" required pattern="[A-Za-z0-9_\-]{3,20}" value={form.code} onChange={set('code')} />
          </div>
          <div className="col-sm-2">
            <label className="form-label small" htmlFor="pr-pct">Знижка, %</label>
            <input id="pr-pct" type="number" min="1" max="50" className="form-control form-control-sm" required value={form.percent} onChange={set('percent')} />
          </div>
          <div className="col-sm-6">
            <label className="form-label small" htmlFor="pr-desc">Опис</label>
            <input id="pr-desc" className="form-control form-control-sm" maxLength={200} value={form.description} onChange={set('description')} />
          </div>
          <div className="col-6 col-sm-3">
            <label className="form-label small" htmlFor="pr-from">Діє з</label>
            <input id="pr-from" type="date" className="form-control form-control-sm" value={form.validFrom} onChange={set('validFrom')} />
          </div>
          <div className="col-6 col-sm-3">
            <label className="form-label small" htmlFor="pr-to">Діє до</label>
            <input id="pr-to" type="date" className="form-control form-control-sm" value={form.validTo} onChange={set('validTo')} />
          </div>
          <div className="col-6 col-sm-2">
            <label className="form-label small" htmlFor="pr-max">Ліміт</label>
            <input id="pr-max" type="number" min="1" className="form-control form-control-sm" placeholder="∞" value={form.maxUses} onChange={set('maxUses')} />
          </div>
          <div className="col-6 col-sm-2">
            <label className="form-label small" htmlFor="pr-min">Від ночей</label>
            <input id="pr-min" type="number" min="1" max="30" className="form-control form-control-sm" value={form.minNights} onChange={set('minNights')} />
          </div>
          <div className="col-sm-2 d-flex align-items-end">
            <div className="form-check mb-1">
              <input id="pr-act" type="checkbox" className="form-check-input" checked={form.active} onChange={set('active')} />
              <label className="form-check-label small" htmlFor="pr-act">Активний</label>
            </div>
          </div>
        </div>
        <div className="mt-3 d-flex gap-2">
          <button className="btn btn-primary btn-sm">{editId ? 'Зберегти' : 'Створити'}</button>
          {editId && <button type="button" className="btn btn-outline-secondary btn-sm" onClick={reset}>Скасувати</button>}
        </div>
      </form>

      {list === null ? (
        <Loader />
      ) : list.length === 0 ? (
        <EmptyState icon="bi-ticket-perforated" title="Промокодів немає" />
      ) : (
        <div className="table-responsive">
          <table className="table table-hover align-middle small">
            <thead>
              <tr>
                <th>Код</th>
                <th>Знижка</th>
                <th>Умови</th>
                <th>Використано</th>
                <th>Стан</th>
                <th className="text-end">Дії</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const [label, color] = promoState(p);
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="font-monospace fw-semibold">{p.code}</div>
                      <div className="text-muted">{p.description}</div>
                    </td>
                    <td>{p.percent}%</td>
                    <td className="text-muted">
                      {p.validFrom || p.validTo ? <div>{p.validFrom ? formatDate(p.validFrom) : '…'} — {p.validTo ? formatDate(p.validTo) : '…'}</div> : <div>без обмежень у часі</div>}
                      {p.minNights && <div>від {p.minNights} ночей</div>}
                    </td>
                    <td>{p.uses || 0}{p.maxUses ? ` / ${p.maxUses}` : ''}</td>
                    <td><span className={`badge text-bg-${color}`}>{label}</span></td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-outline-secondary btn-sm me-1" onClick={() => toggle(p)} title={p.active ? 'Вимкнути' : 'Увімкнути'}>
                        <i className={`bi ${p.active ? 'bi-pause' : 'bi-play'}`} />
                      </button>
                      <button className="btn btn-outline-primary btn-sm me-1" onClick={() => edit(p)} title="Редагувати">
                        <i className="bi bi-pencil" />
                      </button>
                      <button className="btn btn-outline-danger btn-sm" onClick={() => remove(p)} title="Видалити">
                        <i className="bi bi-trash" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
