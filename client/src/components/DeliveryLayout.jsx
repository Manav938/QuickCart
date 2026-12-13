import { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  Store,
  Truck,
  User,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { io } from 'socket.io-client';
import { apiOrigin } from '../api/apiClient.js';
import { getDeliveryNotifications, toggleDeliveryAvailability } from '../api/deliveryApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotify } from '../context/NotificationContext.jsx';

const DELIVERY_LINKS = [
  ['/delivery', 'Dashboard', LayoutDashboard, true],
  ['/delivery/available', 'Available Orders', Package, false],
  ['/delivery/orders', 'My Orders', ClipboardList, false],
  ['/delivery/active', 'Active Deliveries', Truck, false],
  ['/delivery/completed', 'Completed Deliveries', CheckCircle2, false],
  ['/delivery/history', 'Delivery History', Clock, false],
  ['/delivery/earnings', 'Earnings', IndianRupee, false],
  ['/delivery/notifications', 'Notifications', Bell, false],
  ['/delivery/profile', 'My Profile', User, false],
  ['/delivery/settings', 'Settings', Settings, false],
];

const MOBILE_TABS = [
  ['/delivery', 'Home', LayoutDashboard, true],
  ['/delivery/available', 'Pool', Package, false],
  ['/delivery/active', 'Active', Truck, false],
  ['/delivery/earnings', 'Earnings', IndianRupee, false],
  ['/delivery/profile', 'Profile', User, false],
];

export function DeliveryLayout() {
  const { user, setUser, logout } = useAuth();
  const notify = useNotify();
  const [menuOpen, setMenuOpen] = useState(false);
  const [available, setAvailable] = useState(user?.isAvailable !== false);
  const [toggling, setToggling] = useState(false);
  const [notifCount, setNotifCount] = useState(0);

  useEffect(() => {
    setAvailable(user?.isAvailable !== false);
  }, [user?.isAvailable]);

  function loadNotifCount() {
    getDeliveryNotifications()
      .then((d) => setNotifCount((d.notifications || []).filter((n) => n.kind !== 'announcement').length))
      .catch(() => {});
  }

  useEffect(() => {
    loadNotifCount();
    const socket = io(apiOrigin(), { transports: ['websocket', 'polling'] });
    socket.on('order:created', loadNotifCount);
    socket.on('order:updated', loadNotifCount);
    return () => socket.disconnect();
  }, []);

  async function toggleStatus() {
    setToggling(true);
    try {
      const data = await toggleDeliveryAvailability(!available);
      setAvailable(data.isAvailable);
      setUser((cur) => (cur ? { ...cur, isAvailable: data.isAvailable } : cur));
      notify(data.isAvailable ? 'You are now Online for deliveries.' : 'You are now Offline.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setToggling(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper pb-16 text-ink md:grid md:grid-cols-[240px_1fr] md:pb-0">
      <aside className="hidden border-r border-line bg-forest text-paper md:flex md:flex-col">
        <div className="border-b border-white/10 px-5 py-5">
          <Link to="/delivery" className="block">
            <p className="font-serif text-2xl leading-none">QuickCart</p>
            <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-paper/65">Delivery Partner</p>
          </Link>
          <button
            type="button"
            disabled={toggling}
            onClick={toggleStatus}
            className={`mt-4 flex w-full items-center justify-between border px-3 py-2 text-xs transition ${
              available
                ? 'border-paper/40 bg-paper text-forest font-medium'
                : 'border-white/20 bg-white/5 text-paper/80'
            }`}
          >
            <span>{available ? 'Online · Accepting' : 'Offline · Paused'}</span>
            <span className={`h-2 w-2 rounded-full ${available ? 'bg-forest' : 'bg-terracotta'}`} />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4 text-sm">
          {DELIVERY_LINKS.map(([to, label, Icon, end]) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2.5 px-3 py-2 transition ${
                  isActive ? 'bg-paper font-medium text-forest' : 'text-paper/80 hover:bg-white/10'
                }`
              }
            >
              <span className="flex items-center gap-2.5">
                <Icon size={15} />
                <span>{label}</span>
              </span>
              {to === '/delivery/notifications' && notifCount > 0 && (
                <span className="bg-terracotta px-1.5 py-0.5 text-[10px] text-paper">{notifCount}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-white/10 p-4 text-xs">
          <p className="truncate text-paper/70">{user?.name}</p>
          <Link to="/" className="flex items-center gap-2 text-paper/85 hover:underline">
            <Store size={14} /> View storefront
          </Link>
          <button type="button" onClick={logout} className="flex items-center gap-2 text-paper/75 hover:text-paper">
            <LogOut size={14} /> Logout
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-card px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="md:hidden"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle delivery menu"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div className="md:hidden">
              <p className="font-serif text-xl leading-none text-forest">QuickCart Delivery</p>
              <p className="text-[11px] text-muted">{user?.name}</p>
            </div>
            <span className="hidden text-xs text-muted md:inline">
              Signed in as <strong className="text-ink">{user?.name}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={toggling}
              onClick={toggleStatus}
              className={`border px-3 py-1.5 text-xs font-medium transition ${
                available
                  ? 'border-forest bg-forest text-paper'
                  : 'border-line bg-paper text-muted'
              }`}
            >
              {available ? 'Online' : 'Offline'}
            </button>
            <Link
              to="/delivery/notifications"
              className="relative border border-line bg-paper p-2 text-forest"
              aria-label="Notifications"
            >
              <Bell size={16} />
              {notifCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 bg-terracotta px-1 text-[10px] text-paper">
                  {Math.min(9, notifCount)}
                </span>
              )}
            </Link>
          </div>
        </header>

        {menuOpen && (
          <nav className="grid grid-cols-2 gap-1 border-b border-line bg-forest px-4 py-3 text-xs text-paper md:hidden">
            {DELIVERY_LINKS.map(([to, label, _Icon, end]) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setMenuOpen(false)}
                className="px-2 py-2 hover:bg-white/10"
              >
                {label}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                logout();
              }}
              className="col-span-2 mt-1 border-t border-white/15 px-2 pt-2 text-left text-paper/85"
            >
              Logout
            </button>
          </nav>
        )}

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>

      <nav className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-line bg-card md:hidden">
        {MOBILE_TABS.map(([to, label, Icon, end]) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] ${
                isActive ? 'font-medium text-forest' : 'text-muted'
              }`
            }
          >
            <Icon size={16} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
