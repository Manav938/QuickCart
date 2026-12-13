import { Link } from 'react-router-dom';

export function EmptyState({ title, text, action, to }) {
  return (
    <div className="panel px-6 py-12 text-center">
      <p className="font-serif text-3xl">{title}</p>
      {text && <p className="mx-auto mt-2 max-w-md text-sm text-muted">{text}</p>}
      {action && to && (
        <Link to={to} className="btn-primary mt-5">
          {action}
        </Link>
      )}
    </div>
  );
}
