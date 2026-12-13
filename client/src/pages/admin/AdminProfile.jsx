import { useState } from 'react';
import { updateProfile } from '../../api/accountApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';

export default function AdminProfile() {
  const { user, setUser } = useAuth();
  const notify = useNotify();
  const [profile, setProfile] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
  });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  async function saveProfile(event) {
    event.preventDefault();
    setSavingProfile(true);
    try {
      const data = await updateProfile(profile);
      setUser(data.user);
      notify('Admin profile updated.');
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
      notify('Admin password updated.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Administrator</p>
        <h1 className="font-serif text-4xl">Admin profile</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={saveProfile} className="panel space-y-4 p-5">
          <h2 className="font-serif text-2xl">Account details</h2>
          <p className="text-xs text-muted">
            {user?.email} · Role: {user?.role}
          </p>
          <label className="block text-sm">
            Display name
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
          <button className="btn-primary" disabled={savingProfile}>
            {savingProfile ? 'Saving…' : 'Save details'}
          </button>
        </form>

        <form onSubmit={savePassword} className="panel h-fit space-y-4 p-5">
          <h2 className="font-serif text-2xl">Update password</h2>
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
            New password (6+ characters)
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
