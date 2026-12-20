import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import Loader from '../../components/Loader.jsx';
import Alert from '../../components/Alert.jsx';
import RoomForm from './RoomForm.jsx';
import { ROOM_TYPES, formatMoney } from '../../utils/format.js';

export default function AdminRooms() {
  const [rooms, setRooms] = useState(null);
  const [editing, setEditing] = useState(null); // null | 'new' | room
  const [error, setError] = useState('');

  const load = () => api.admin.rooms().then((d) => setRooms(d.rooms)).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const save = async (data) => {
    if (editing === 'new') await api.admin.createRoom(data);
    else await api.admin.updateRoom(editing.id, data);
    setEditing(null);
    load();
  };

  const remove = async (room) => {
    if (!window.confirm(`Видалити номер № ${room.number}?`)) return;
    try {
      await api.admin.deleteRoom(room.id);
      setRooms((list) => list.filter((r) => r.id !== room.id));
    } catch (e) {
      setError(e.message);
    }
  };

  if (editing) return <RoomForm room={editing === 'new' ? null : editing} onSave={save} onCancel={() => setEditing(null)} />;

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="h5 mb-0">Номери</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setEditing('new')}><i className="bi bi-plus-lg me-1" />Додати номер</button>
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {rooms === null ? (
        <Loader />
      ) : (
        <div className="table-responsive">
          <table className="table table-hover align-middle small">
            <thead>
              <tr>
                <th>№</th>
                <th>Назва</th>
                <th>Тип</th>
                <th>Місць</th>
                <th>Ціна</th>
                <th>Стан</th>
                <th className="text-end">Дії</th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((r) => (
                <tr key={r.id} className={r.active === false ? 'table-secondary' : ''}>
                  <td>{r.number}</td>
                  <td>{r.title}</td>
                  <td>{ROOM_TYPES[r.type]}</td>
                  <td>{r.capacity}</td>
                  <td>{formatMoney(r.pricePerNight)}</td>
                  <td>{r.active === false ? 'Неактивний' : 'Активний'}</td>
                  <td className="text-end text-nowrap">
                    <button className="btn btn-outline-primary btn-sm me-1" onClick={() => setEditing(r)} title="Редагувати"><i className="bi bi-pencil" /></button>
                    <button className="btn btn-outline-danger btn-sm" onClick={() => remove(r)} title="Видалити"><i className="bi bi-trash" /></button>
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
