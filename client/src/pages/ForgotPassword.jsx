import { useState } from 'react';
import { Link } from 'react-router-dom';
import { forgotPassword } from '../api/authApi.js';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const data = await forgotPassword(email);
      setMessage(data.message || 'Request received.');
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <form onSubmit={submit} className="panel space-y-4 p-6 shadow-soft sm:p-8">
        <p className="kicker">Account</p>
        <h1 className="font-serif text-3xl">Reset password</h1>
        <p className="text-sm leading-6 text-muted">
          This local store does not send reset emails. If you are already signed in, you can update your password from Account &gt; Profile.
        </p>
        <label className="block text-sm font-medium">
          Email address
          <input
            className="field mt-1.5"
            required
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <button className="btn-primary w-full py-3" disabled={busy}>
          {busy ? 'Checking…' : 'Send request'}
        </button>
        {message && (
          <div className="border border-line bg-paper p-3 text-xs leading-5 text-ink">
            {message}
          </div>
        )}
        <p className="text-sm">
          <Link to="/login" className="text-forest underline">
            Back to sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
