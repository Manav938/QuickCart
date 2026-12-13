import { Link } from 'react-router-dom';

export function Unauthorized({ admin = false, delivery = false }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <p className="kicker">Access</p>
      <h1 className="mt-2 font-serif text-4xl">This area is closed.</h1>
      <p className="mt-3 text-sm text-muted">
        {admin
          ? 'The store desk is limited to administrator accounts.'
          : delivery
          ? 'The delivery desk is limited to delivery partner and administrator accounts.'
          : 'Sign in to open this part of your account.'}
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link to="/" className="btn-line">Back to the market</Link>
        {!admin && !delivery && <Link to="/login" className="btn-primary">Sign in</Link>}
      </div>
    </div>
  );
}
