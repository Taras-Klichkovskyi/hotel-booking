// Перевикористовувана пагінація (Каталог, Адмінпанель → Бронювання).
export default function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  const items = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) items.push(p);
    else if (items[items.length - 1] !== '…') items.push('…');
  }
  return (
    <nav className="mt-4" aria-label="Сторінки">
      <ul className="pagination pagination-sm justify-content-center mb-0">
        <li className={`page-item ${page <= 1 ? 'disabled' : ''}`}>
          <button className="page-link" onClick={() => onChange(page - 1)} aria-label="Попередня">‹</button>
        </li>
        {items.map((p, i) =>
          p === '…' ? (
            <li key={`gap${i}`} className="page-item disabled"><span className="page-link">…</span></li>
          ) : (
            <li key={p} className={`page-item ${p === page ? 'active' : ''}`}>
              <button className="page-link" onClick={() => onChange(p)}>{p}</button>
            </li>
          ),
        )}
        <li className={`page-item ${page >= pages ? 'disabled' : ''}`}>
          <button className="page-link" onClick={() => onChange(page + 1)} aria-label="Наступна">›</button>
        </li>
      </ul>
    </nav>
  );
}
