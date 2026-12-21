import { useState } from 'react';
import useTitle from '../hooks/useTitle.js';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Alert from '../components/Alert.jsx';
import { HOTEL, FAQ } from '../utils/hotel.js';

export default function Contacts() {
  useTitle('Контакти');
  const { user } = useAuth();
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '', text: '' });
  const [status, setStatus] = useState(null);
  const [sending, setSending] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    setStatus(null);
    try {
      await api.sendMessage(form);
      setStatus({ type: 'success', text: 'Дякуємо! Ми відповімо на вашу пошту найближчим часом.' });
      setForm((f) => ({ ...f, text: '' }));
    } catch (err) {
      setStatus({ type: 'danger', text: err.message });
    } finally {
      setSending(false);
    }
  };

  const bbox = `${HOTEL.lon - 0.006},${HOTEL.lat - 0.003},${HOTEL.lon + 0.006},${HOTEL.lat + 0.003}`;

  return (
    <div className="container py-4">
      <h1 className="h3 mb-4">Контакти</h1>
      <div className="contacts-layout">
        <div className="d-flex flex-column gap-3">
          <div className="card card-body contact-list">
            <div><i className="bi bi-geo-alt" /><span>{HOTEL.address}</span></div>
            <div><i className="bi bi-telephone" /><a href={`tel:${HOTEL.phone.replace(/\s/g, '')}`}>{HOTEL.phone}</a></div>
            <div><i className="bi bi-envelope" /><a href={`mailto:${HOTEL.email}`}>{HOTEL.email}</a></div>
            <div><i className="bi bi-clock" /><span>Рецепція працює цілодобово</span></div>
          </div>
          <div className="map-wrap">
            <iframe
              title="Карта розташування готелю"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${HOTEL.lat},${HOTEL.lon}`}
              loading="lazy"
            />
          </div>
        </div>

        <form className="card card-body" onSubmit={submit}>
          <h2 className="h5">Напишіть нам</h2>
          <p className="small text-muted">Питання щодо бронювання, групових заїздів чи послуг готелю.</p>
          {status && <Alert type={status.type} onClose={() => setStatus(null)}>{status.text}</Alert>}
          <div className="row g-2">
            <div className="col-sm-6">
              <label className="form-label small" htmlFor="c-name">Ім’я*</label>
              <input id="c-name" className="form-control" required value={form.name} onChange={set('name')} />
            </div>
            <div className="col-sm-6">
              <label className="form-label small" htmlFor="c-email">Email*</label>
              <input id="c-email" type="email" className="form-control" required value={form.email} onChange={set('email')} />
            </div>
            <div className="col-12">
              <label className="form-label small" htmlFor="c-phone">Телефон</label>
              <input id="c-phone" type="tel" className="form-control" value={form.phone} onChange={set('phone')} />
            </div>
            <div className="col-12">
              <label className="form-label small" htmlFor="c-text">Повідомлення*</label>
              <textarea id="c-text" className="form-control" rows="5" required minLength={5} value={form.text} onChange={set('text')} />
            </div>
          </div>
          <button className="btn btn-primary mt-3 align-self-start" disabled={sending}>
            <i className="bi bi-send me-1" />{sending ? 'Надсилаємо...' : 'Надіслати'}
          </button>
        </form>
      </div>

      <h2 className="h4 mt-5 mb-3">Часті запитання</h2>
      <div className="accordion" id="faq">
        {FAQ.map(([q, a], i) => (
          <div className="accordion-item" key={q}>
            <h3 className="accordion-header">
              <button className={`accordion-button ${i ? 'collapsed' : ''}`} type="button" data-bs-toggle="collapse" data-bs-target={`#faq-${i}`}>
                {q}
              </button>
            </h3>
            <div id={`faq-${i}`} className={`accordion-collapse collapse ${i ? '' : 'show'}`} data-bs-parent="#faq">
              <div className="accordion-body">{a}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
