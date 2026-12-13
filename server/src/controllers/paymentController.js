import crypto from 'crypto';
import { Order } from '../models/Order.js';
import { getJwtSecret } from '../middleware/auth.js';
import { commitVerifiedOrder, validateAndPriceOrderDraft } from './orderController.js';

function getRazorpayKeys() {
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  return {
    enabled: Boolean(keyId && keySecret),
    keyId,
    keySecret,
  };
}

function signSession(payload) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getJwtSecret()).update(encoded).digest('hex');
  return `${encoded}.${sig}`;
}

function verifyLocalSession(token) {
  const [encoded, sig] = String(token || '').split('.');
  if (!encoded || !sig) return null;
  const expected = crypto.createHmac('sha256', getJwtSecret()).update(encoded).digest('hex');
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export function getPaymentConfig(_req, res) {
  const rzp = getRazorpayKeys();
  return res.json({
    success: true,
    mode: rzp.enabled ? 'razorpay' : 'local_gateway',
    keyId: rzp.enabled ? rzp.keyId : null,
  });
}

export async function createPaymentSession(req, res, next) {
  try {
    const {
      items,
      customerName,
      phone,
      deliveryAddress,
      couponCode = '',
      idempotencyKey,
    } = req.body;

    if (idempotencyKey) {
      const existingOrder = await Order.findOne({ idempotencyKey: String(idempotencyKey) });
      if (existingOrder) {
        return res.json({
          success: true,
          alreadyPaid: true,
          order: existingOrder,
        });
      }
    }

    const priced = await validateAndPriceOrderDraft({
      items,
      customerName,
      phone,
      deliveryAddress,
      couponCode,
      user: req.user,
    });
    if (!priced.ok) {
      return res.status(priced.status).json({ success: false, message: priced.message });
    }

    const amountPaise = Math.round(priced.totalAmount * 100);
    const rzp = getRazorpayKeys();

    if (rzp.enabled) {
      const auth = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: `qc_${Date.now()}`,
        }),
      });
      const rzpData = await rzpRes.json();
      if (!rzpRes.ok) {
        return res.status(502).json({
          success: false,
          message: rzpData?.error?.description || 'Failed to initialize Razorpay order.',
        });
      }

      return res.json({
        success: true,
        mode: 'razorpay',
        keyId: rzp.keyId,
        gatewayOrderId: rzpData.id,
        amount: priced.totalAmount,
        amountPaise,
        currency: 'INR',
      });
    }

    const gatewayOrderId = `qcpay_${crypto.randomBytes(6).toString('hex')}`;
    const merchantVpa = process.env.UPI_MERCHANT_VPA || 'quickcart@upi';
    const upiUri = `upi://pay?pa=${encodeURIComponent(merchantVpa)}&pn=QuickCart&am=${priced.totalAmount.toFixed(2)}&cu=INR&tr=${encodeURIComponent(gatewayOrderId)}`;
    const sessionToken = signSession({
      gatewayOrderId,
      userId: req.user._id.toString(),
      amount: priced.totalAmount,
      exp: Date.now() + 15 * 60 * 1000,
    });

    return res.json({
      success: true,
      mode: 'local_gateway',
      gatewayOrderId,
      sessionToken,
      merchantVpa,
      upiUri,
      amount: priced.totalAmount,
      amountPaise,
      currency: 'INR',
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyPaymentAndCreateOrder(req, res, next) {
  try {
    const {
      mode,
      gatewayOrderId,
      transactionId,
      signature,
      sessionToken,
      paymentMethod = 'UPI (Online)',
      items,
      customerName,
      phone,
      deliveryAddress,
      deliveryInstructions = '',
      couponCode = '',
      idempotencyKey,
    } = req.body;

    const rzp = getRazorpayKeys();
    let verifiedGateway = 'quickcart-pay';
    let finalTxId = transactionId;

    if (mode === 'razorpay' || rzp.enabled) {
      if (!gatewayOrderId || !transactionId || !signature) {
        return res.status(400).json({ success: false, message: 'Missing Razorpay verification fields.' });
      }
      const expectedSig = crypto
        .createHmac('sha256', rzp.keySecret)
        .update(`${gatewayOrderId}|${transactionId}`)
        .digest('hex');
      if (expectedSig !== signature) {
        return res.status(400).json({ success: false, message: 'Payment signature verification failed.' });
      }
      verifiedGateway = 'razorpay';
    } else {
      const payload = verifyLocalSession(sessionToken);
      if (!payload || payload.userId !== req.user._id.toString() || payload.gatewayOrderId !== gatewayOrderId) {
        return res.status(400).json({ success: false, message: 'Invalid or tampered payment session.' });
      }
      if (Date.now() > payload.exp) {
        return res.status(400).json({ success: false, message: 'Payment session expired. Please try again.' });
      }
      finalTxId = finalTxId || `TXN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    }

    const result = await commitVerifiedOrder({
      user: req.user,
      io: req.app.get('io'),
      items,
      customerName,
      phone,
      deliveryAddress,
      deliveryInstructions,
      paymentMethod,
      paymentStatus: 'Paid',
      paymentDetails: {
        gateway: verifiedGateway,
        gatewayOrderId: gatewayOrderId || '',
        transactionId: finalTxId,
        signatureVerified: true,
        paidAt: new Date(),
      },
      couponCode,
      idempotencyKey,
    });

    if (!result.ok) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    return res.status(result.status).json({
      success: true,
      ...(result.duplicatePrevented ? { duplicatePrevented: true } : {}),
      order: result.order,
    });
  } catch (err) {
    return next(err);
  }
}
