import { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Boxes,
  ChevronDown,
  ClipboardList,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  Package,
  Search,
  Settings,
  Store,
  Tag,
  Truck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { getAdminNotifications } from '../api/adminApi.js';
import { apiOrigin } from '../api/apiClient.js';
import { useAuth } from '../context/AuthContext.jsx';

const ADMIN_LINKS = [
  ['/admin', 'Dashboard', LayoutDashboard, true],
  ['/admin/products', 'Products', Package, false],
  ['/admin/categories', 'Categories', FolderTree, false],
  ['/admin/inventory', 'Inventory', Boxes, false],
  ['/admin/orders', 'Orders', ClipboardList, false],
  ['/admin/customers', 'Customers', Users, false],
  ['/admin/delivery', 'Delivery', Truck, false],
  ['/admin/coupons', 'Coupons', Tag, false],
  ['/admin/reviews', 'Reviews', MessageSquareQuote, false],
  ['/admin/analytics', 'Analytics', BarChart3, false],
  ['/admin/notifications', 'Notifications', Bell, false],
  ['/admin/settings', 'Website Settings', Settings, false],
  ['/admin/profile', 'Admin Profile', UserCheck, false],
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] = useState([]);

  function refreshNotifications() {
    getAdminNotifications()
      .then((d) => setNotifications(d.notifications || []))
      .catch(() => {});
  }

  useEffect(() => {
    refreshNotifications();
    const socket = io(apiOrigin(), { transports: ['websocket', 'polling'] });
    socket.on('order:created', refreshNotifications);
    socket.on('order:updated', refreshNotifications);
    socket.on('inventory:updated', refreshNotifications);
    return () => socket.disconnect();
  }, []);

  function submitSearch(event) {
    event.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    if (q.toUpperCase().startsWith('QC-')) {
      navigate(`/admin/orders?search=${encodeURIComponent(q)}`);
    } else {
      navigate(`/admin/products?search=${encodeURIComponent(q)}`);
    }
    setSearchQuery('');
  }

  const alertCount = notifications.filter((n) => n.kind === 'low_stock' || n.kind === 'out_of_stock').length;

  return (
    <div className="min-h-screen bg-paper text-ink md:grid md:grid-cols-[248px_1fr]">
      <aside className="hidden border-r border-line bg-forest text-paper md:flex md:flex-col">
        <div className="border-b border-white/10 px-5 py-5">
          <Link to="/admin" className="block">
            <p className="font-serif text-2xl leading-none">QuickCart</p>
            <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-paper/65">Store Desk</p>
          </Link>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4 text-sm">
          {ADMIN_LINKS.map(([to, label, Icon, end]) => (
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
              {to === '/admin/notifications' && alertCount > 0 && (
                <span className="bg-terracotta px-1.5 py-0.5 text-[10px] text-paper">{alertCount}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-white/10 p-4 text-xs">
          <Link to="/" className="flex items-center gap-2 text-paper/85 hover:underline">
            <Store size={14} /> View storefront
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-2 text-paper/75 hover:text-paper"
          >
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
              onClick={() => setOpen((v) => !v)}
              aria-label="Toggle admin menu"
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
            <span className="font-serif text-xl text-forest md:hidden">QuickCart Desk</span>
          </div>

          <form onSubmit={submitSearch} className="hidden max-w-md flex-1 items-center border border-line bg-paper sm:flex">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Jump to product or order # (e.g. QC-...)"
              className="w-full bg-transparent px-3 py-1.5 text-xs outline-none placeholder:text-muted"
            />
            <button type="submit" className="px-2.5 text-forest" aria-label="Search admin">
              <Search size={14} />
            </button>
          </form>

          <div className="ml-auto flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative border border-line bg-paper p-2 text-forest hover:border-sage"
              >
                <Bell size={16} />
                {notifications.length > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 bg-terracotta px-1 text-[10px] text-paper">
                    {Math.min(9, notifications.length)}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="panel absolute right-0 top-full z-40 mt-2 w-80 p-3 shadow-soft">
                  <div className="flex items-center justify-between border-b border-line pb-2">
                    <span className="text-xs font-medium uppercase tracking-wide text-sage">Alerts &amp; feed</span>
                    <Link
                      to="/admin/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-forest underline"
                    >
                      View all
                    </Link>
                  </div>
                  <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto text-xs">
                    {notifications.slice(0, 6).map((n) => (
                      <li key={n.id} className="border-b border-line pb-2 last:border-0">
                        <Link
                          to={n.link}
                          onClick={() => setNotifOpen(false)}
                          className="block hover:text-forest"
                        >
                          <p className="font-medium text-ink">{n.title}</p>
                          <p className="text-muted">{n.detail}</p>
                        </Link>
                      </li>
                    ))}
                    {notifications.length === 0 && <li className="py-3 text-muted">No active alerts.</li>}
                  </ul>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 border border-line bg-paper px-3 py-1.5 text-xs hover:border-sage"
              >
                <span className="hidden font-medium sm:inline">{user?.name}</span>
                <span className="sm:hidden">Admin</span>
                <ChevronDown size={13} />
              </button>

              {profileOpen && (
                <div className="panel absolute right-0 top-full z-40 mt-2 w-48 p-2 text-xs shadow-soft">
                  <p className="truncate border-b border-line px-2 py-1.5 text-muted">{user?.email}</p>
                  <Link
                    to="/admin/profile"
                    onClick={() => setProfileOpen(false)}
                    className="block px-2 py-2 hover:bg-paper"
                  >
                    Admin Profile
                  </Link>
                  <Link
                    to="/admin/settings"
                    onClick={() => setProfileOpen(false)}
                    className="block px-2 py-2 hover:bg-paper"
                  >
                    Website Settings
                  </Link>
                  <Link
                    to="/"
                    onClick={() => setProfileOpen(false)}
                    className="block px-2 py-2 hover:bg-paper"
                  >
                    View Storefront
                  </Link>
                  <button
                    type="button"
                    onClick={logout}
                    className="block w-full border-t border-line px-2 py-2 text-left text-terracotta hover:bg-paper"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {open && (
          <nav className="grid grid-cols-2 gap-1 border-b border-line bg-forest px-4 py-3 text-xs text-paper md:hidden">
            {ADMIN_LINKS.map(([to, label, _Icon, end]) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setOpen(false)}
                className="px-2 py-2 hover:bg-white/10"
              >
                {label}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                logout();
              }}
              className="col-span-2 mt-1 border-t border-white/15 px-2 pt-2 text-left text-paper/85"
            >
              Logout
            </button>
          </nav>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
