import { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Lock, QrCode, X } from 'lucide-react';
import upiQr from '../assets/upi-qr.jpg';
import { formatINR } from '../utils/currency.js';

export function PaymentModal({ open, session, method, onClose, onConfirm, busy }) {
  const [tab, setTab] = useState(method === 'Card (Online)' ? 'card' : 'upi');
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [utr, setUtr] = useState('');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [expiry, setExpiry] = useState('12/29');
  const [cvv, setCvv] = useState('123');
  const [error, setError] = useState('');

  useEffect(() => {
    setTab(method === 'Card (Online)' ? 'card' : 'upi');
    setError('');
    setUtr('');
    setSecondsLeft(15 * 60);
  }, [open, method, session?.gatewayOrderId]);

  useEffect(() => {
    if (!open || !session) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [open, session]);

  if (!open || !session) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  function submit(event) {
    event.preventDefault();
    setError('');
    if (secondsLeft <= 0) {
      setError('QR session expired. Close and generate a fresh payment session.');
      return;
    }

    if (tab === 'upi') {
      const cleanUtr = utr.trim();
      if (cleanUtr && cleanUtr.length < 6) {
        setError('UTR / Reference number must be at least 6 characters.');
        return;
      }
      onConfirm({
        paymentMethod: 'UPI (Online)',
        transactionId: cleanUtr || `UPIQR-${Date.now().toString().slice(-8)}`,
      });
      return;
    }

    const digits = cardNumber.replace(/\s+/g, '');
    if (digits.length < 12 || !/^\d{2}\/\d{2}$/.test(expiry.trim()) || cvv.trim().length < 3) {
      setError('Enter valid card number, MM/YY expiry, and 3-digit CVV.');
      return;
    }
    onConfirm({
      paymentMethod: 'Card (Online)',
      transactionId: `CARD-${Date.now().toString().slice(-8)}`,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4">
      <div className="panel max-h-[92vh] w-full max-w-md overflow-y-auto bg-card p-6 shadow-soft">
        <div className="flex items-start justify-between border-b border-line pb-4">
          <div>
            <p className="kicker">QuickCart Pay</p>
            <h2 className="mt-1 font-serif text-2xl">{formatINR(session.amount)}</h2>
            <p className="text-xs text-muted">
              Session {session.gatewayOrderId} · Expires in {mins}:{secs}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close payment window" disabled={busy}>
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('upi');
              setError('');
            }}
            className={tab === 'upi' ? 'btn-primary py-2 text-xs' : 'btn-line py-2 text-xs'}
          >
            <QrCode size={14} /> UPI QR Scan
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('card');
              setError('');
            }}
            className={tab === 'card' ? 'btn-primary py-2 text-xs' : 'btn-line py-2 text-xs'}
          >
            <CreditCard size={14} /> Card
          </button>
        </div>

        <form onSubmit={submit} className="mt-4 space-y-4">
          {tab === 'upi' ? (
            <div className="space-y-3">
              <div className="flex flex-col items-center border border-line bg-paper p-4 text-center">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-forest">
                  Scan &amp; Pay {formatINR(session.amount)}
                </p>
                <div className="mt-3 overflow-hidden border border-line bg-card p-2">
                  <img
                    src={upiQr}
                    alt={`UPI QR scanner for ${formatINR(session.amount)}`}
                    className="h-52 w-52 object-contain"
                  />
                </div>
                <p className="mt-2.5 text-[11px] text-muted">
                  Scan with Google Pay, PhonePe, Paytm, BHIM, or any UPI app and pay {formatINR(session.amount)}.
                </p>
              </div>

              <label className="block text-xs font-medium text-muted">
                UPI UTR / Reference number (optional)
                <input
                  className="field mt-1 text-sm"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  placeholder="Enter 12-digit UTR or leave blank for test"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="block text-sm font-medium">
                Card number
                <input
                  className="field mt-1.5"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-medium">
                  Expiry (MM/YY)
                  <input
                    className="field mt-1.5"
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                  />
                </label>
                <label className="block text-sm font-medium">
                  CVV
                  <input
                    className="field mt-1.5"
                    type="password"
                    maxLength={4}
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value)}
                  />
                </label>
              </div>
            </div>
          )}

          {error && <p className="text-xs text-terracotta">{error}</p>}

          <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
            {tab === 'upi' ? <CheckCircle2 size={15} /> : <Lock size={14} />}
            {busy
              ? 'Verifying payment…'
              : tab === 'upi'
              ? `I've scanned & paid ${formatINR(session.amount)}`
              : `Pay ${formatINR(session.amount)}`}
          </button>

          <button
            type="button"
            className="btn-line w-full py-2 text-xs text-terracotta"
            disabled={busy}
            onClick={() => {
              setError('Payment was declined or cancelled. Try again or use Cash on Delivery.');
            }}
          >
            Simulate declined payment
          </button>
        </form>
      </div>
    </div>
  );
}
