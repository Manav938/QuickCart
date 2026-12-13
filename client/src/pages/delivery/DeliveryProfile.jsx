import { useEffect, useState } from 'react';
import { updateProfile } from '../../api/accountApi.js';
import { getDeliveryDashboard, toggleDeliveryAvailability } from '../../api/deliveryApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';
import { formatINR } from '../../utils/currency.js';

export default function DeliveryProfile() {
  const { user, setUser, logout } = useAuth();
  const notify = useNotify();
  const [profile, setProfile] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [stats, setStats] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getDeliveryDashboard()
      .then((d) => setStats(d.stats))
      .catch(() => {});
  }, []);

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const data = await updateProfile(profile);
      setUser(data.user);
      notify('Profile updated.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function savePassword(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const data = await updateProfile(passwords);
      setUser(data.user);
      setPasswords({ currentPassword: '', newPassword: '' });
      notify('Password updated.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus() {
    try {
      const res = await toggleDeliveryAvailability(!(user?.isAvailable !== false));
      setUser((cur) => (cur ? { ...cur, isAvailable: res.isAvailable } : cur));
      notify(res.isAvailable ? 'You are Online.' : 'You are Offline.');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker">Partner account</p>
          <h1 className="font-serif text-4xl">My profile</h1>
        </div>
        <button type="button" onClick={logout} className="btn-line text-xs text-terracotta">
          Logout
        </button>
      </div>

      {stats && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="panel p-4">
            <p className="text-xs uppercase tracking-wide text-sage">Completed deliveries</p>
            <p className="mt-1 font-serif text-3xl">{stats.completedCount}</p>
          </div>
          <div className="panel p-4">
            <p className="text-xs uppercase tracking-wide text-sage">Completion rate</p>
            <p className="mt-1 font-serif text-3xl">{stats.completionRate}%</p>
          </div>
          <div className="panel p-4">
            <p className="text-xs uppercase tracking-wide text-sage">Monthly earnings</p>
            <p className="mt-1 font-serif text-3xl">{formatINR(stats.monthlyEarnings)}</p>
          </div>
        </div>
      )}

      <div className="panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="font-medium">Delivery availability status</p>
          <p className="text-xs text-muted">
            Currently {user?.isAvailable !== false ? 'Online — visible to store dispatch' : 'Offline — paused'}.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleStatus}
          className={user?.isAvailable !== false ? 'btn-primary text-xs' : 'btn-line text-xs'}
        >
          {user?.isAvailable !== false ? 'Switch to Offline' : 'Go Online'}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={saveProfile} className="panel space-y-4 p-5">
          <h2 className="font-serif text-2xl">Personal details</h2>
          <p className="text-xs text-muted">Email: {user?.email}</p>
          <label className="block text-sm">
            Full name
            <input
              className="field mt-1"
              required
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            Contact phone
            <input
              className="field mt-1"
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
            />
          </label>
          <button className="btn-primary" disabled={saving}>
            Save details
          </button>
        </form>

        <form onSubmit={savePassword} className="panel h-fit space-y-4 p-5">
          <h2 className="font-serif text-2xl">Change password</h2>
          <label className="block text-sm">
            Current password
            <input
              type="password"
              required
              className="field mt-1"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            New password (6+ chars)
            <input
              type="password"
              required
              minLength={6}
              className="field mt-1"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            />
          </label>
          <button className="btn-line" disabled={saving}>
            Update password
          </button>
        </form>
      </div>
    </div>
  );
}
