import { useEffect, useState } from 'react';
import { addAddress, deleteAddress, getAddresses, updateAddress } from '../api/accountApi.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { ErrorState } from '../components/ErrorState.jsx';
import { LoadingState } from '../components/LoadingState.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotify } from '../context/NotificationContext.jsx';

const empty = {
  label: 'Home',
  recipientName: '',
  phone: '',
  street: '',
  landmark: '',
  city: 'Pune',
  state: 'Maharashtra',
  pincode: '',
  isDefault: false,
};

export default function AccountAddresses() {
  const { user } = useAuth();
  const notify = useNotify();
  const [addresses, setAddresses] = useState([]);
  const [draft, setDraft] = useState({
    ...empty,
    recipientName: user?.name || '',
    phone: user?.phone || '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function load() {
    setLoading(true);
    setError('');
    getAddresses()
      .then((data) => setAddresses(data.addresses || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  async function submit(event) {
    event.preventDefault();
    try {
      const data = await addAddress(draft);
      setAddresses(data.addresses || []);
      setDraft({ ...empty, recipientName: user?.name || '', phone: user?.phone || '' });
      notify('Address saved.');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function makeDefault(id) {
    try {
      const data = await updateAddress(id, { isDefault: true });
      setAddresses(data.addresses || []);
      notify('Default address updated.');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function remove(id) {
    try {
      const data = await deleteAddress(id);
      setAddresses(data.addresses || []);
      notify('Address removed.');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  if (loading) return <LoadingState label="Loading addresses…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Delivery</p>
        <h1 className="font-serif text-4xl">Saved addresses</h1>
      </div>

      {addresses.length === 0 ? (
        <EmptyState title="No saved addresses" text="Add an address below for faster checkout." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {addresses.map((address) => (
            <div key={address._id} className="panel flex flex-col justify-between p-4 text-sm">
              <div>
                <p className="font-medium">
                  {address.label}{' '}
                  {address.isDefault && (
                    <span className="ml-2 bg-forest px-2 py-0.5 text-[10px] uppercase tracking-wider text-paper">
                      Default
                    </span>
                  )}
                </p>
                <p className="mt-1">
                  {address.recipientName} · {address.phone}
                </p>
                <p className="mt-1 text-muted">
                  {address.street}
                  {address.landmark ? `, ${address.landmark}` : ''}, {address.city}, {address.state}{' '}
                  {address.pincode}
                </p>
              </div>
              <div className="mt-4 flex gap-4 border-t border-line pt-3 text-xs">
                {!address.isDefault && (
                  <button
                    type="button"
                    className="font-medium text-forest hover:underline"
                    onClick={() => makeDefault(address._id)}
                  >
                    Make default
                  </button>
                )}
                <button
                  type="button"
                  className="text-terracotta hover:underline"
                  onClick={() => remove(address._id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="panel space-y-4 p-5">
        <h2 className="font-serif text-2xl">Add a new address</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ['label', 'Label (Home / Work)', true],
            ['recipientName', 'Recipient name', true],
            ['phone', 'Phone', true],
            ['street', 'Street address', true],
            ['landmark', 'Landmark (optional)', false],
            ['city', 'City', true],
            ['state', 'State', true],
            ['pincode', 'Pincode', true],
          ].map(([field, label, req]) => (
            <input
              key={field}
              required={req}
              placeholder={label}
              value={draft[field]}
              onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
              className={`field ${field === 'street' ? 'sm:col-span-2' : ''}`}
            />
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.isDefault}
            onChange={(e) => setDraft({ ...draft, isDefault: e.target.checked })}
          />
          Set as default delivery address
        </label>
        <button className="btn-primary">Add address</button>
      </form>
    </div>
  );
}
