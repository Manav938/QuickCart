import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <p className="kicker">404</p>
      <h1 className="mt-2 font-serif text-4xl">That aisle does not exist.</h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        The page you followed may have moved or the link may be out of date.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary">Back to market</Link>
        <Link to="/shop" className="btn-line">Browse shop</Link>
        <Link to="/smart-basket" className="btn-line">Smart Basket</Link>
      </div>
    </div>
  );
}
