import { useState } from 'react';
import { updateProfile } from '../api/accountApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotify } from '../context/NotificationContext.jsx';

export default function AccountProfile() {
  const { user, setUser } = useAuth();
  const notify = useNotify();

  const [profile, setProfile] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    monthlyBudget: user?.monthlyBudget || 0,
  });
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  async function saveProfile(event) {
    event.preventDefault();
    setSavingProfile(true);
    try {
      const data = await updateProfile(profile);
      setUser(data.user);
      notify('Profile updated.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(event) {
    event.preventDefault();
    setSavingPassword(true);
    try {
      const data = await updateProfile(passwords);
      setUser(data.user);
      setPasswords({ currentPassword: '', newPassword: '' });
      notify('Password updated.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Settings</p>
        <h1 className="font-serif text-4xl">Profile & password</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={saveProfile} className="panel space-y-4 p-5">
          <h2 className="font-serif text-2xl">Personal details</h2>
          <p className="text-xs text-muted">
            Signed in as {user?.email} ({user?.role})
          </p>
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
            Phone number
            <input
              className="field mt-1"
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              placeholder="Phone"
            />
          </label>
          <label className="block text-sm">
            Monthly grocery budget (₹)
            <input
              type="number"
              min="0"
              className="field mt-1"
              value={profile.monthlyBudget}
              onChange={(e) => setProfile({ ...profile, monthlyBudget: Number(e.target.value) })}
            />
          </label>
          <button className="btn-primary" disabled={savingProfile}>
            {savingProfile ? 'Saving…' : 'Save profile'}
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
            New password (min 6 characters)
            <input
              type="password"
              required
              minLength={6}
              className="field mt-1"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            />
          </label>
          <button className="btn-line" disabled={savingPassword}>
            {savingPassword ? 'Updating…' : 'Update password'}
          </button>
        </form>
      </div>
    </div>
  );
}
