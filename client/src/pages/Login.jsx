import { useState } from 'react';
import { Eye, EyeOff, ListChecks, ShoppingBasket, Tag } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotify } from '../context/NotificationContext.jsx';

const DEMO_ACCOUNTS = {
  customer: {
    label: 'Customer (aarav@quickcart.local)',
    identifier: 'aarav@quickcart.local',
    password: 'customer123',
  },
  delivery: {
    label: 'Delivery Partner (rohan.delivery@quickcart.local)',
    identifier: 'rohan.delivery@quickcart.local',
    password: 'delivery123',
  },
  admin: {
    label: 'Store Admin (admin@quickcart.local)',
    identifier: 'admin@quickcart.local',
    password: 'admin123',
  },
};

export default function Login() {
  const { login } = useAuth();
  const notify = useNotify();
  const navigate = useNavigate();
  const location = useLocation();
  const [accountType, setAccountType] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  function handleRolePreset(value) {
    setAccountType(value);
    const preset = DEMO_ACCOUNTS[value];
    if (preset) {
      setIdentifier(preset.identifier);
      setPassword(preset.password);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const user = await login({ identifier, password });
      notify('Signed in.');
      const fallback =
        user.role === 'admin' ? '/admin' : user.role === 'delivery' ? '/delivery' : '/account';
      navigate(location.state?.from || fallback, { replace: true });
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl py-4">
      <div className="grid overflow-hidden border border-line bg-card shadow-soft md:grid-cols-[0.95fr_1.05fr]">
        <aside className="flex flex-col justify-between bg-forest p-7 text-paper sm:p-9">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-paper/65">QuickCart · Indie Market</p>
            <h1 className="mt-3 font-serif text-4xl leading-tight">Shop smarter. Spend better.</h1>
            <p className="mt-3 text-sm leading-6 text-paper/80">
              Sign in as a customer, delivery partner, or store administrator using one unified portal.
            </p>
          </div>

          <ul className="mt-8 space-y-4 border-t border-white/15 pt-6 text-sm text-paper/90">
            <li className="flex items-start gap-3">
              <ShoppingBasket size={18} className="mt-0.5 shrink-0 text-terracotta" />
              <span>Build budget-aware baskets from live local stock.</span>
            </li>
            <li className="flex items-start gap-3">
              <Tag size={18} className="mt-0.5 shrink-0 text-terracotta" />
              <span>Compare clear unit prices across every pack size.</span>
            </li>
            <li className="flex items-start gap-3">
              <ListChecks size={18} className="mt-0.5 shrink-0 text-terracotta" />
              <span>Track orders live from store packing to doorstep delivery.</span>
            </li>
          </ul>
        </aside>

        <div className="p-6 sm:p-9">
          <p className="kicker">Member access</p>
          <h2 className="mt-1 font-serif text-3xl">Sign in</h2>
          <p className="mt-1 text-sm text-muted">Enter your credentials or pick a local role below.</p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm font-medium">
              Quick role selector
              <select
                className="field mt-1.5"
                value={accountType}
                onChange={(e) => handleRolePreset(e.target.value)}
              >
                <option value="">Choose role to quick-fill (Customer / Delivery / Admin)…</option>
                {Object.entries(DEMO_ACCOUNTS).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-medium">
              Email or username
              <input
                className="field mt-1.5"
                required
                type="text"
                autoComplete="username"
                placeholder="aarav@quickcart.local"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </label>

            <label className="block text-sm font-medium">
              Password
              <div className="relative mt-1.5">
                <input
                  className="field pr-10"
                  required
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  minLength={6}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            <div className="flex items-center justify-between text-xs">
              <Link to="/forgot-password" className="text-muted underline hover:text-ink">
                Forgot password?
              </Link>
              <Link to="/register" className="font-medium text-forest underline">
                Create an account
              </Link>
            </div>

            <button className="btn-primary w-full py-3" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
