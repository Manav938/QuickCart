import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Heart, MapPin, Menu, ShieldCheck, ShoppingBasket, Truck, User, X } from 'lucide-react';
import { checkDeliveryAvailability, listServiceAreas } from '../api/deliveryApi.js';
import { SearchBar } from './SearchBar.jsx';
import { CartDrawer } from './CartDrawer.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useWishlist } from '../context/WishlistContext.jsx';

const LINKS = [
  ['/shop', 'Shop'],
  ['/smart-basket', 'Smart Basket'],
  ['/lists', 'Lists'],
];

const LOCATION_KEY = 'quickcart_delivery_area';

export function Navbar() {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const { items: wishlist } = useWishlist();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [pincode, setPincode] = useState('');
  const [areas, setAreas] = useState([]);
  const [locResult, setLocResult] = useState(() => {
    try {
      const saved = localStorage.getItem(LOCATION_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [locError, setLocError] = useState('');

  useEffect(() => {
    if (!locOpen || areas.length > 0) return;
    listServiceAreas()
      .then((d) => setAreas(d.areas || []))
      .catch(() => {});
  }, [locOpen, areas.length]);

  async function verifyLocation(pinToCheck) {
    const clean = String(pinToCheck ?? pincode).trim();
    if (!clean) return;
    setLocError('');
    try {
      const data = await checkDeliveryAvailability({ pincode: clean });
      if (data.available && data.area) {
        setLocResult(data.area);
        localStorage.setItem(LOCATION_KEY, JSON.stringify(data.area));
        setLocOpen(false);
      } else {
        setLocError(data.message || 'Delivery not available in this area.');
      }
    } catch (err) {
      setLocError(err.message);
    }
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <button type="button" className="md:hidden" aria-label="Open menu" onClick={() => setMenu((v) => !v)}>
            {menu ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Link to="/" className="shrink-0">
            <span className="font-serif text-2xl leading-none text-forest">QuickCart</span>
            <span className="mt-0.5 hidden text-[11px] tracking-wide text-muted sm:block">
              Shop smarter. Spend better.
            </span>
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => setLocOpen((v) => !v)}
              className="hidden items-center gap-1.5 border border-line bg-card px-2.5 py-1.5 text-xs text-ink hover:border-sage lg:inline-flex"
              title="Check delivery availability"
            >
              <MapPin size={13} className="text-terracotta" />
              <span>{locResult ? `${locResult.pincode} · ${locResult.estimatedWindow}` : 'Select location'}</span>
            </button>

            {locOpen && (
              <div className="panel absolute left-0 top-full z-50 mt-2 w-72 p-4 shadow-soft">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium uppercase tracking-wide text-sage">Delivery availability</p>
                  <button type="button" onClick={() => setLocOpen(false)} aria-label="Close location modal">
                    <X size={14} />
                  </button>
                </div>
                <form
                  className="mt-2.5 flex gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    verifyLocation();
                  }}
                >
                  <input
                    className="field py-1.5 text-xs"
                    placeholder="Enter pincode (e.g. 411004)"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                  />
                  <button type="submit" className="btn-primary shrink-0 px-3 py-1.5 text-xs">
                    Check
                  </button>
                </form>
                {locError && <p className="mt-2 text-xs text-terracotta">{locError}</p>}
                {areas.length > 0 && (
                  <div className="mt-3 border-t border-line pt-2.5">
                    <p className="text-[11px] text-muted">Serviceable areas:</p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {areas.slice(0, 6).map((a) => (
                        <button
                          key={a._id || a.pincode}
                          type="button"
                          onClick={() => verifyLocation(a.pincode)}
                          className="border border-line bg-paper px-2 py-1 text-[11px] hover:border-sage"
                        >
                          {a.pincode} ({a.city})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <nav className="hidden items-center gap-5 text-sm md:flex">
            {LINKS.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  isActive ? 'font-medium text-forest underline underline-offset-4' : 'text-muted hover:text-ink'
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden min-w-0 flex-1 md:block">
            <SearchBar compact />
          </div>

          <div className="ml-auto flex items-center gap-3 text-sm">
            {user?.role === 'delivery' && (
              <NavLink
                to="/delivery"
                className={({ isActive }) =>
                  `hidden items-center gap-1 border px-2.5 py-1 text-xs sm:inline-flex ${
                    isActive ? 'border-forest bg-forest text-paper' : 'border-line bg-card text-forest hover:border-sage'
                  }`
                }
              >
                <Truck size={13} />
                Delivery
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `hidden items-center gap-1 border px-2.5 py-1 text-xs sm:inline-flex ${
                    isActive ? 'border-forest bg-forest text-paper' : 'border-line bg-card text-forest hover:border-sage'
                  }`
                }
              >
                <ShieldCheck size={13} />
                Admin
              </NavLink>
            )}
            <Link to="/wishlist" className="relative hidden text-muted hover:text-ink sm:inline-flex" aria-label="Wishlist">
              <Heart size={19} />
              {wishlist.length > 0 && (
                <span className="absolute -right-2 -top-2 bg-sage px-1.5 text-[10px] text-paper">
                  {wishlist.length}
                </span>
              )}
            </Link>
            {user ? (
              <Link to="/account" className="hidden items-center gap-1.5 text-muted hover:text-ink sm:inline-flex">
                <User size={16} />
                <span>{user.name.split(' ')[0]}</span>
              </Link>
            ) : (
              <Link to="/login" className="text-muted hover:text-ink">
                Sign in
              </Link>
            )}
            {user && (
              <button type="button" className="hidden text-muted hover:text-ink sm:inline" onClick={logout}>
                Sign out
              </button>
            )}
            <button type="button" className="relative text-forest" aria-label="Open cart" onClick={() => setOpen(true)}>
              <ShoppingBasket size={20} />
              {cart.itemCount > 0 && (
                <span className="absolute -right-2 -top-2 bg-terracotta px-1.5 text-[10px] font-medium text-paper">
                  {cart.itemCount}
                </span>
              )}
            </button>
          </div>
        </div>
        <div className="border-t border-line px-4 py-2 md:hidden">
          <SearchBar />
        </div>
        {menu && (
          <nav className="flex flex-col gap-3 border-t border-line bg-card px-4 py-4 text-sm md:hidden">
            {LINKS.map(([to, label]) => (
              <Link key={to} to={to} onClick={() => setMenu(false)}>
                {label}
              </Link>
            ))}
            <Link to="/wishlist" onClick={() => setMenu(false)}>
              Wishlist {wishlist.length > 0 ? `(${wishlist.length})` : ''}
            </Link>
            <Link to={user ? '/account' : '/login'} onClick={() => setMenu(false)}>
              {user ? 'Account' : 'Sign in'}
            </Link>
            {user?.role === 'delivery' && (
              <Link to="/delivery" className="font-medium text-forest" onClick={() => setMenu(false)}>
                Delivery dashboard
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link to="/admin" className="font-medium text-forest" onClick={() => setMenu(false)}>
                Admin dashboard
              </Link>
            )}
            {user && (
              <button
                type="button"
                className="text-left text-terracotta"
                onClick={() => {
                  setMenu(false);
                  logout();
                }}
              >
                Sign out
              </button>
            )}
          </nav>
        )}
      </header>
      <CartDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
}
