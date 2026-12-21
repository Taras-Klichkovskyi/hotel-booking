import { useState } from 'react';
import RoomCard from '../../components/RoomCard.jsx';
import { ROOM_TYPES } from '../../utils/format.js';

const EMPTY = { number: '', title: '', type: 'standard', pricePerNight: '', capacity: 2, beds: '', area: '', floor: 1, image: '', gallery: '', amenities: '', description: '', active: true };

export default function RoomForm({ room, onSave, onCancel }) {
  const [form, setForm] = useState(room ? { ...EMPTY, ...room, amenities: (room.amenities || []).join(', '), gallery: (room.gallery || []).join('\n') } : EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSave({
        ...form,
        pricePerNight: Number(form.pricePerNight),
        capacity: Number(form.capacity),
        area: Number(form.area) || 0,
        floor: Number(form.floor) || 0,
        gallery: form.gallery.split('\n').map((x) => x.trim()).filter(Boolean),
      });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  // Попередній перегляд картки у тому вигляді, як її побачать клієнти (повторне використання RoomCard).
  const preview = {
    ...form,
    id: room?.id || 'preview',
    pricePerNight: Number(form.pricePerNight) || 0,
    amenities: form.amenities.split(',').map((s) => s.trim()).filter(Boolean),
  };

  return (
    <div className="room-form-layout">
      <form className="card card-body" onSubmit={submit}>
        <h2 className="h5">{room ? `Редагування номера № ${room.number}` : 'Новий номер'}</h2>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        <div className="row g-2">
          <div className="col-4">
            <label className="form-label small">№ кімнати*</label>
            <input className="form-control form-control-sm" required value={form.number} onChange={set('number')} />
          </div>
          <div className="col-8">
            <label className="form-label small">Назва*</label>
            <input className="form-control form-control-sm" required value={form.title} onChange={set('title')} />
          </div>
          <div className="col-6">
            <label className="form-label small">Тип*</label>
            <select className="form-select form-select-sm" value={form.type} onChange={set('type')}>
              {Object.entries(ROOM_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="col-6">
            <label className="form-label small">Ціна за ніч, грн*</label>
            <input type="number" min="1" className="form-control form-control-sm" required value={form.pricePerNight} onChange={set('pricePerNight')} />
          </div>
          <div className="col-4">
            <label className="form-label small">Місткість*</label>
            <input type="number" min="1" max="20" className="form-control form-control-sm" required value={form.capacity} onChange={set('capacity')} />
          </div>
          <div className="col-4">
            <label className="form-label small">Площа, м²</label>
            <input type="number" min="0" className="form-control form-control-sm" value={form.area} onChange={set('area')} />
          </div>
          <div className="col-4">
            <label className="form-label small">Поверх</label>
            <input type="number" className="form-control form-control-sm" value={form.floor} onChange={set('floor')} />
          </div>
          <div className="col-12">
            <label className="form-label small">Ліжка</label>
            <input className="form-control form-control-sm" value={form.beds} onChange={set('beds')} />
          </div>
          <div className="col-12">
            <label className="form-label small">Зручності (через кому)</label>
            <input className="form-control form-control-sm" value={form.amenities} onChange={set('amenities')} />
          </div>
          <div className="col-12">
            <label className="form-label small">Головне фото (посилання або шлях /images/...)</label>
            <input className="form-control form-control-sm" value={form.image} onChange={set('image')} />
          </div>
          <div className="col-12">
            <label className="form-label small">Галерея (кожне фото з нового рядка)</label>
            <textarea className="form-control form-control-sm" rows="2" value={form.gallery} onChange={set('gallery')} />
          </div>
          <div className="col-12">
            <label className="form-label small">Опис</label>
            <textarea className="form-control form-control-sm" rows="3" value={form.description} onChange={set('description')} />
          </div>
          <div className="col-12 form-check ms-1">
            <input id="rf-active" type="checkbox" className="form-check-input" checked={form.active} onChange={set('active')} />
            <label htmlFor="rf-active" className="form-check-label small">Доступний для бронювання</label>
          </div>
        </div>
        <div className="d-flex gap-2 mt-3">
          <button className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Збереження...' : 'Зберегти'}</button>
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onCancel}>Скасувати</button>
        </div>
      </form>
      <div>
        <p className="small text-muted mb-2">Попередній перегляд картки</p>
        <RoomCard room={preview} favorite={false} actions={<span className="badge text-bg-secondary">перегляд</span>} />
      </div>
    </div>
  );
}
