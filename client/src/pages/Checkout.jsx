import { useEffect, useState } from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { addAddress, getAddresses } from '../api/accountApi.js';
import { checkDeliveryAvailability } from '../api/deliveryApi.js';
import {
  createOrder,
  createPaymentSession,
  getPaymentConfig,
  validateCoupon,
  verifyPayment,
} from '../api/ordersApi.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { LoadingState } from '../components/LoadingState.jsx';
import { PaymentModal } from '../components/PaymentModal.jsx';
import { PriceSummary } from '../components/PriceSummary.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useNotify } from '../context/NotificationContext.jsx';
import { readCoupon, writeCoupon } from '../utils/coupon.js';
import { formatINR } from '../utils/currency.js';

const PAYMENTS = [
  ['UPI (Online)', 'Scan UPI QR code'],
  ['Card (Online)', 'Debit or credit card'],
  ['Cash on Delivery', 'Pay at your doorstep'],
];

const blank = {
  label: 'Home',
  recipientName: '',
  phone: '',
  street: '',
  landmark: '',
  city: '',
  state: '',
  pincode: '',
};

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Checkout() {
  const { user } = useAuth();
  const { cart, refresh } = useCart();
  const notify = useNotify();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState({
    ...blank,
    recipientName: user?.name || '',
    phone: user?.phone || '',
  });
  const [instructions, setInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI (Online)');
  const [paymentMode, setPaymentMode] = useState('local_gateway');
  const [paymentSession, setPaymentSession] = useState(null);
  const [pendingPayload, setPendingPayload] = useState(null);
  const [couponCode, setCouponCode] = useState(readCoupon()?.code || '');
  const [couponDiscount, setCouponDiscount] = useState(readCoupon()?.discount || 0);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [idempotencyKey] = useState(() =>
    crypto.randomUUID ? crypto.randomUUID() : String(Date.now())
  );

  useEffect(() => {
    Promise.all([getAddresses(), getPaymentConfig().catch(() => ({ mode: 'local_gateway' }))])
      .then(([addrData, payCfg]) => {
        const list = addrData.addresses || [];
        setAddresses(list);
        const preferred = list.find((item) => item.isDefault) || list[0];
        if (preferred) setSelectedId(preferred._id);
        if (payCfg?.mode) setPaymentMode(payCfg.mode);
      })
      .catch((err) => notify(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [notify]);

  const selected = addresses.find((item) => item._id === selectedId);
  const activePincode = (selected?.pincode || draft.pincode || '').trim();
  const [areaCheck, setAreaCheck] = useState(null);

  useEffect(() => {
    if (activePincode.length < 5) {
      setAreaCheck(null);
      return;
    }
    let active = true;
    checkDeliveryAvailability({ pincode: activePincode })
      .then((res) => {
        if (active) setAreaCheck(res);
      })
      .catch(() => {
        if (active) setAreaCheck(null);
      });
    return () => {
      active = false;
    };
  }, [activePincode]);

  async function applyCoupon() {
    const code = couponCode.trim().toUpperCase();
    if (!code) {
      setCouponDiscount(0);
      writeCoupon(null);
      return;
    }
    try {
      const data = await validateCoupon(code, cart.subtotal);
      setCouponDiscount(data.discountAmount || 0);
      writeCoupon({ code: data.coupon.code, discount: data.discountAmount });
      setCouponCode(data.coupon.code);
      notify(`Coupon ${data.coupon.code} applied.`);
    } catch (err) {
      setCouponDiscount(0);
      writeCoupon(null);
      notify(err.message, 'error');
    }
  }

  async function resolveAddress() {
    if (selected) return selected;
    if (
      !draft.recipientName ||
      !draft.phone ||
      !draft.street ||
      !draft.city ||
      !draft.state ||
      !draft.pincode
    ) {
      throw new Error('Please fill in all required delivery address fields.');
    }
    const saved = await addAddress({ ...draft, isDefault: addresses.length === 0 });
    setAddresses(saved.addresses || []);
    const created = saved.addresses[saved.addresses.length - 1];
    setSelectedId(created._id);
    return created;
  }

  async function finalizeVerifiedOrder(verificationPayload) {
    setPlacing(true);
    try {
      const data = await verifyPayment(verificationPayload);
      setPaymentSession(null);
      setPendingPayload(null);
      writeCoupon(null);
      await refresh();
      navigate(`/order-success/${data.order._id}`, { replace: true });
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setPlacing(false);
    }
  }

  async function placeOrder(event) {
    event.preventDefault();
    if (placing || cart.items.length === 0) return;
    setPlacing(true);

    try {
      const address = await resolveAddress();
      const basePayload = {
        items: cart.items.map((item) => ({ productId: item.product._id, quantity: item.quantity })),
        customerName: address.recipientName || user.name,
        phone: address.phone || user.phone,
        deliveryAddress: address,
        deliveryInstructions: instructions,
        paymentMethod,
        couponCode: couponDiscount > 0 ? couponCode : '',
        idempotencyKey,
      };

      if (paymentMethod === 'Cash on Delivery') {
        const data = await createOrder(basePayload);
        writeCoupon(null);
        await refresh();
        navigate(`/order-success/${data.order._id}`, { replace: true });
        return;
      }

      const session = await createPaymentSession(basePayload);
      if (session.alreadyPaid && session.order) {
        writeCoupon(null);
        await refresh();
        navigate(`/order-success/${session.order._id}`, { replace: true });
        return;
      }

      if (session.mode === 'razorpay') {
        const loaded = await loadRazorpayScript();
        if (!loaded) {
          throw new Error('Could not load Razorpay Checkout script.');
        }
        const rzp = new window.Razorpay({
          key: session.keyId,
          amount: session.amountPaise,
          currency: session.currency,
          name: 'QuickCart',
          description: 'Grocery order payment',
          order_id: session.gatewayOrderId,
          prefill: {
            name: basePayload.customerName,
            email: user?.email || '',
            contact: basePayload.phone,
          },
          handler: (response) => {
            finalizeVerifiedOrder({
              ...basePayload,
              mode: 'razorpay',
              paymentMethod: 'Razorpay (Online)',
              gatewayOrderId: response.razorpay_order_id,
              transactionId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
          },
          modal: {
            ondismiss: () => setPlacing(false),
          },
          theme: { color: '#283C2C' },
        });
        rzp.open();
        return;
      }

      setPendingPayload(basePayload);
      setPaymentSession(session);
      setPlacing(false);
    } catch (err) {
      notify(err.message, 'error');
      setPlacing(false);
    }
  }

  if (loading) return <LoadingState label="Loading saved addresses…" />;
  if (cart.items.length === 0) {
    return (
      <EmptyState
        title="Nothing to check out"
        text="Your cart is empty."
        action="Return to the shop"
        to="/shop"
      />
    );
  }

  return (
    <>
      <form onSubmit={placeOrder} className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="panel space-y-5 p-5">
            <div>
              <p className="kicker">Checkout</p>
              <h1 className="mt-1 font-serif text-4xl">Delivery & payment</h1>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                <ShieldCheck size={15} className="text-forest" />
                {paymentMode === 'razorpay'
                  ? 'Razorpay Checkout enabled with server-side signature verification.'
                  : 'Server-verified UPI, Card, and Cash on Delivery checkout.'}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">1. Delivery address</p>
              {addresses.map((address) => (
                <label
                  key={address._id}
                  className={`flex cursor-pointer gap-3 border p-3.5 text-sm ${
                    selectedId === address._id ? 'border-forest bg-paper' : 'border-line bg-card'
                  }`}
                >
                  <input
                    type="radio"
                    name="address"
                    checked={selectedId === address._id}
                    onChange={() => setSelectedId(address._id)}
                  />
                  <span>
                    <strong>{address.label}</strong> · {address.recipientName}, {address.phone}
                    <br />
                    <span className="text-muted">
                      {address.street}
                      {address.landmark ? `, ${address.landmark}` : ''}, {address.city}, {address.state}{' '}
                      {address.pincode}
                    </span>
                  </span>
                </label>
              ))}
              <button type="button" className="btn-quiet text-xs" onClick={() => setSelectedId('')}>
                + Deliver to a different address
              </button>
              {areaCheck && (
                <p className={`text-xs ${areaCheck.available ? 'text-forest' : 'text-terracotta'}`}>
                  {areaCheck.message}
                </p>
              )}
            </div>

            {!selected && (
              <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
                {[
                  ['label', 'Label (Home / Work)'],
                  ['recipientName', 'Recipient name'],
                  ['phone', 'Phone number'],
                  ['street', 'Street address'],
                  ['landmark', 'Landmark (optional)'],
                  ['city', 'City'],
                  ['state', 'State'],
                  ['pincode', 'Pincode'],
                ].map(([field, label]) => (
                  <input
                    key={field}
                    className={`field ${field === 'street' ? 'sm:col-span-2' : ''}`}
                    required={field !== 'landmark' && field !== 'label'}
                    placeholder={label}
                    value={draft[field]}
                    onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
                  />
                ))}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium">
                2. Delivery instructions (optional)
                <textarea
                  className="field mt-1.5"
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Gate code, ring bell, leave at doorstep…"
                />
              </label>
            </div>

            <div>
              <p className="text-sm font-medium">3. Payment method</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {PAYMENTS.map(([method, caption]) => (
                  <label
                    key={method}
                    className={`flex cursor-pointer items-start gap-2 border p-3 text-xs ${
                      paymentMethod === method ? 'border-forest bg-paper font-medium' : 'border-line bg-card'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      className="mt-0.5"
                      checked={paymentMethod === method}
                      onChange={() => setPaymentMethod(method)}
                    />
                    <span>
                      <span className="block text-ink">{method}</span>
                      <span className="font-normal text-muted">{caption}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium">4. Promo code</p>
              <div className="mt-1.5 flex gap-2">
                <input
                  className="field uppercase"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Coupon code"
                />
                <button type="button" className="btn-line shrink-0" onClick={applyCoupon}>
                  Apply
                </button>
              </div>
            </div>
          </section>

          <section className="panel p-5">
            <h2 className="font-serif text-2xl">Order review ({cart.itemCount} items)</h2>
            <ul className="mt-4 divide-y divide-line text-sm">
              {cart.items.map((item) => (
                <li key={item.product._id} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex items-center gap-3">
                    <img src={item.product.image} alt="" className="h-12 w-10 bg-paper object-cover" />
                    <div>
                      <p className="font-medium">{item.product.name}</p>
                      <p className="text-xs text-muted">
                        {item.product.unit} × {item.quantity} ({formatINR(item.product.price)} each)
                      </p>
                    </div>
                  </div>
                  <span className="font-medium">{formatINR(item.lineTotal)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="space-y-4">
          <PriceSummary
            subtotal={cart.subtotal}
            productDiscount={cart.productDiscount}
            couponDiscount={couponDiscount}
            budget={user?.monthlyBudget}
          />
          <button className="btn-primary w-full py-3" disabled={placing}>
            <CheckCircle2 size={16} />
            {placing
              ? 'Processing…'
              : paymentMethod === 'Cash on Delivery'
              ? 'Place order (Cash on Delivery)'
              : 'Continue to payment'}
          </button>
        </div>
      </form>

      <PaymentModal
        open={Boolean(paymentSession)}
        session={paymentSession}
        method={paymentMethod}
        busy={placing}
        onClose={() => {
          setPaymentSession(null);
          setPendingPayload(null);
        }}
        onConfirm={({ paymentMethod: chosenMethod, transactionId }) => {
          finalizeVerifiedOrder({
            ...pendingPayload,
            mode: 'local_gateway',
            paymentMethod: chosenMethod,
            gatewayOrderId: paymentSession.gatewayOrderId,
            sessionToken: paymentSession.sessionToken,
            transactionId,
          });
        }}
      />
    </>
  );
}
