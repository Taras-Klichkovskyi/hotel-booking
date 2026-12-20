// Перевикористовуваний бейдж статусу бронювання (Кабінет, Адмінпанель).
import { STATUS } from '../utils/format.js';

export default function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, color: 'light' };
  return <span className={`badge text-bg-${s.color}`}>{s.label}</span>;
}
