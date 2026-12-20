export default function EmptyState({ icon = 'bi-inbox', title, children }) {
  return (
    <div className="empty-state">
      <i className={`bi ${icon}`} />
      <h5>{title}</h5>
      {children && <div className="text-muted">{children}</div>}
    </div>
  );
}
