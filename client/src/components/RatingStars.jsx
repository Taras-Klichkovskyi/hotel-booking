export default function RatingStars({ value, count, onChange }) {
  const stars = [1, 2, 3, 4, 5];
  if (onChange) {
    return (
      <div className="rating-stars rating-stars--input" role="radiogroup" aria-label="Оцінка">
        {stars.map((s) => (
          <button type="button" key={s} className="btn btn-link p-0" onClick={() => onChange(s)} aria-label={`${s} з 5`}>
            <i className={`bi ${s <= value ? 'bi-star-fill' : 'bi-star'}`} />
          </button>
        ))}
      </div>
    );
  }
  if (!value) return <span className="text-muted small">Ще немає відгуків</span>;
  return (
    <span className="rating-stars" title={`${value} з 5`}>
      {stars.map((s) => (
        <i key={s} className={`bi ${s <= Math.round(value) ? 'bi-star-fill' : 'bi-star'}`} />
      ))}
      <span className="ms-1 small text-muted">
        {value}
        {count !== undefined && ` (${count})`}
      </span>
    </span>
  );
}
