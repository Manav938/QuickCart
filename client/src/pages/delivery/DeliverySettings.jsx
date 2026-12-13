import { useState } from 'react';
import { toggleDeliveryAvailability } from '../../api/deliveryApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';

export default function DeliverySettings() {
  const { user, setUser, logout } = useAuth();
  const notify = useNotify();
  const [busy, setBusy] = useState(false);

  async function toggleStatus() {
    setBusy(true);
    try {
      const res = await toggleDeliveryAvailability(!(user?.isAvailable !== false));
      setUser((cur) => (cur ? { ...cur, isAvailable: res.isAvailable } : cur));
      notify(res.isAvailable ? 'Set to Online.' : 'Set to Offline.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <p className="kicker">Preferences</p>
        <h1 className="font-serif text-4xl">Delivery settings</h1>
      </div>

      <div className="panel space-y-4 p-5 text-sm">
        <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
          <div>
            <p className="font-medium">Dispatch availability</p>
            <p className="text-xs text-muted">
              Toggle whether the store team sees you as Online for new assignments.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={toggleStatus}
            className={user?.isAvailable !== false ? 'btn-primary text-xs' : 'btn-line text-xs'}
          >
            {user?.isAvailable !== false ? 'Online' : 'Offline'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">Session security</p>
            <p className="text-xs text-muted">Signed in as {user?.email}</p>
          </div>
          <button type="button" onClick={logout} className="btn-line text-xs text-terracotta">
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
