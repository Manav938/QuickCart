import { Heart, ListChecks, MapPin, Package, User, UserCircle2 } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const NAV = [
  ['/account', 'Overview', UserCircle2, true],
  ['/account/orders', 'Orders', Package, false],
  ['/account/wishlist', 'Wishlist', Heart, false],
  ['/account/lists', 'Shopping lists', ListChecks, false],
  ['/account/addresses', 'Addresses', MapPin, false],
  ['/account/profile', 'Profile & password', User, false],
];

export function AccountLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="grid gap-8 md:grid-cols-[230px_1fr]">
      <aside className="panel h-fit p-4">
        <div className="border-b border-line pb-3">
          <p className="kicker">Member</p>
          <p className="mt-1 font-serif text-xl">{user?.name}</p>
          <p className="truncate text-xs text-muted">{user?.email}</p>
        </div>
        <nav className="mt-3 space-y-1 text-sm">
          {NAV.map(([to, label, Icon, end]) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 transition ${
                  isActive ? 'bg-forest text-paper' : 'text-ink hover:bg-paper'
                }`
              }
            >
              <Icon size={15} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button
          type="button"
          onClick={logout}
          className="mt-4 w-full border-t border-line pt-3 text-left text-xs text-terracotta hover:underline"
        >
          Sign out
        </button>
      </aside>
      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
