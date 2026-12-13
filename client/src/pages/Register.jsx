import { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotify } from '../context/NotificationContext.jsx';

export default function Register() {
  const { register } = useAuth();
  const notify = useNotify();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: 'customer' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  function set(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const user = await register(form);
      notify('Account created.');
      navigate(user.role === 'delivery' ? '/delivery' : '/account', { replace: true });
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
            <p className="text-xs uppercase tracking-[0.18em] text-paper/65">Join QuickCart</p>
            <h1 className="mt-3 font-serif text-4xl leading-tight">Groceries planned around your budget.</h1>
            <p className="mt-3 text-sm leading-6 text-paper/80">
              Create your local account as a Customer to shop or as a Delivery Partner to fulfill neighborhood orders.
            </p>
          </div>

          <ul className="mt-8 space-y-4 border-t border-white/15 pt-6 text-sm text-paper/90">
            <li className="flex items-start gap-3">
              <Wallet size={18} className="mt-0.5 shrink-0 text-terracotta" />
              <span>Set a monthly grocery budget with live cart feedback.</span>
            </li>
            <li className="flex items-start gap-3">
              <Sparkles size={18} className="mt-0.5 shrink-0 text-terracotta" />
              <span>Save favorite Smart Basket configurations for one-click refills.</span>
            </li>
            <li className="flex items-start gap-3">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-terracotta" />
              <span>Your cart, lists, and delivery assignments persist in local MongoDB.</span>
            </li>
          </ul>
        </aside>

        <div className="p-6 sm:p-9">
          <p className="kicker">New member</p>
          <h2 className="mt-1 font-serif text-3xl">Create an account</h2>
          <p className="mt-1 text-sm text-muted">Choose your account type and enter your details below.</p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm font-medium">
              Account type
              <select
                className="field mt-1.5"
                value={form.role}
                onChange={(e) => set('role', e.target.value)}
              >
                <option value="customer">Customer</option>
                <option value="delivery">Delivery Partner</option>
              </select>
            </label>

            <label className="block text-sm font-medium">
              Full name
              <input
                className="field mt-1.5"
                required
                placeholder="Your full name"
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
              />
            </label>

            <label className="block text-sm font-medium">
              Email address
              <input
                className="field mt-1.5"
                required
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
              />
            </label>

            <label className="block text-sm font-medium">
              Phone number <span className="font-normal text-muted">(optional)</span>
              <input
                className="field mt-1.5"
                type="tel"
                placeholder="10-digit mobile number"
                value={form.phone}
                onChange={(e) => set('phone', e.target.value)}
              />
            </label>

            <label className="block text-sm font-medium">
              Password
              <div className="relative mt-1.5">
                <input
                  className="field pr-10"
                  required
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={6}
                  placeholder="At least 6 characters"
                  value={form.password}
                  onChange={(e) => set('password', e.target.value)}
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

            <button className="btn-primary w-full py-3" disabled={busy}>
              {busy ? 'Creating account…' : 'Create account'}
            </button>
          </form>

          <p className="mt-5 text-sm text-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-forest underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
