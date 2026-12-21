import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState.jsx';
import useTitle from '../hooks/useTitle.js';

export default function NotFound() {
  useTitle('Сторінку не знайдено');
  return (
    <div className="container py-5">
      <EmptyState icon="bi-signpost-split" title="Сторінку не знайдено (404)">
        <Link to="/" className="btn btn-primary btn-sm mt-2">На головну</Link>
      </EmptyState>
    </div>
  );
}
