import crypto from 'crypto';
import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { Coupon } from '../models/Coupon.js';
import { getStoreSettings } from '../models/StoreSetting.js';
import { computeCouponDiscount } from './couponController.js';

export const FREE_DELIVERY_THRESHOLD = 500;
export const FLAT_DELIVERY_FEE = 15;

const ALLOWED_PAYMENTS = [
  'UPI (Online)',
  'Card (Online)',
  'Razorpay (Online)',
  'Cash on Delivery',
  'Cash on Delivery (Demo)',
  'UPI on Delivery (Demo)',
  'Card on Delivery (Demo)',
];

async function generateOrderNumber() {
  const suffix = crypto.randomInt(1000, 9999);
  const ts = String(Date.now()).slice(-4);
  return `QC-${new Date().getFullYear()}-${ts}${suffix}`;
}

export async function validateAndPriceOrderDraft({ items, customerName, phone, deliveryAddress, couponCode, user }) {
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, status: 400, message: 'Your cart is empty.' };
  }

  const cleanName = String(customerName || user?.name || '').trim();
  const cleanPhone = String(phone || user?.phone || '').trim();
  if (!cleanName || !cleanPhone) {
    return { ok: false, status: 400, message: 'Customer name and contact phone number are required.' };
  }

  const addrObj =
    typeof deliveryAddress === 'string'
      ? { street: deliveryAddress.trim(), recipientName: cleanName, phone: cleanPhone }
      : deliveryAddress || {};

  if (!addrObj.street || !String(addrObj.street).trim()) {
    return { ok: false, status: 400, message: 'A valid delivery street address is required.' };
  }

  const mergedRequests = new Map();
  for (const raw of items) {
    const pid = String(raw.productId || raw._id || '');
    const qty = Math.floor(Number(raw.quantity));
    if (!mongoose.Types.ObjectId.isValid(pid) || !Number.isFinite(qty) || qty <= 0) {
      return { ok: false, status: 400, message: 'Invalid product or quantity in cart.' };
    }
    mergedRequests.set(pid, (mergedRequests.get(pid) || 0) + qty);
  }

  const ids = [...mergedRequests.keys()];
  const products = await Product.find({ _id: { $in: ids } }).lean();
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  let subtotal = 0;
  let productDiscount = 0;
  for (const [pid, qty] of mergedRequests.entries()) {
    const prod = productMap.get(pid);
    if (!prod || !prod.isActive) {
      return { ok: false, status: 404, message: 'One of the requested items is no longer available.' };
    }
    if (prod.stock < qty) {
      return {
        ok: false,
        status: 409,
        message: `Insufficient stock for "${prod.name}". Only ${prod.stock} available.`,
      };
    }
    const lineTotal = Number((prod.price * qty).toFixed(2));
    const lineMrp = Number(((prod.mrp || prod.price) * qty).toFixed(2));
    subtotal += lineTotal;
    productDiscount += Math.max(0, lineMrp - lineTotal);
  }

  subtotal = Number(subtotal.toFixed(2));
  productDiscount = Number(productDiscount.toFixed(2));

  let appliedCoupon = null;
  let couponDiscount = 0;
  if (couponCode && String(couponCode).trim()) {
    const coupon = await Coupon.findOne({ code: String(couponCode).trim().toUpperCase() });
    const check = computeCouponDiscount(coupon, subtotal);
    if (!check.valid) {
      return { ok: false, status: 400, message: check.message };
    }
    appliedCoupon = coupon;
    couponDiscount = check.discount;
  }

  const settings = await getStoreSettings();
  const threshold = Number(settings?.freeDeliveryThreshold ?? FREE_DELIVERY_THRESHOLD);
  const flatFee = Number(settings?.flatDeliveryFee ?? FLAT_DELIVERY_FEE);

  const afterDiscount = Math.max(0, subtotal - couponDiscount);
  const deliveryFee = afterDiscount >= threshold ? 0 : flatFee;
  const totalAmount = Number((afterDiscount + deliveryFee).toFixed(2));

  return {
    ok: true,
    cleanName,
    cleanPhone,
    addrObj,
    mergedRequests,
    subtotal,
    productDiscount,
    appliedCoupon,
    couponDiscount,
    deliveryFee,
    totalAmount,
  };
}

export async function commitVerifiedOrder({
  user,
  io,
  items,
  customerName,
  phone,
  deliveryAddress,
  deliveryInstructions = '',
  paymentMethod = 'Cash on Delivery',
  paymentStatus = 'Pending',
  paymentDetails = {},
  couponCode = '',
  idempotencyKey,
}) {
  if (idempotencyKey) {
    const existingOrder = await Order.findOne({ idempotencyKey: String(idempotencyKey) });
    if (existingOrder) {
      return { ok: true, status: 200, duplicatePrevented: true, order: existingOrder };
    }
  }

  const priced = await validateAndPriceOrderDraft({
    items,
    customerName,
    phone,
    deliveryAddress,
    couponCode,
    user,
  });
  if (!priced.ok) {
    return priced;
  }

  const decremented = [];
  const rollbackStock = async () => {
    for (const item of decremented) {
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { stock: item.quantity, salesCount: -item.quantity },
      });
    }
  };

  try {
    const orderItems = [];
    for (const [pid, qty] of priced.mergedRequests.entries()) {
      const updatedProd = await Product.findOneAndUpdate(
        { _id: pid, isActive: true, stock: { $gte: qty } },
        { $inc: { stock: -qty, salesCount: qty } },
        { new: true }
      );

      if (!updatedProd) {
        await rollbackStock();
        const checkProd = await Product.findById(pid);
        if (!checkProd || !checkProd.isActive) {
          return { ok: false, status: 404, message: 'One of the requested items is no longer available.' };
        }
        return {
          ok: false,
          status: 409,
          message: `Insufficient stock for "${checkProd.name}". Only ${checkProd.stock} available.`,
        };
      }

      const prevStock = updatedProd.stock + qty;
      updatedProd.stockHistory.unshift({
        delta: -qty,
        previousStock: prevStock,
        newStock: updatedProd.stock,
        reason: 'Customer order placed',
        changedBy: user?.email || priced.cleanName,
      });
      await updatedProd.save();

      decremented.push({ productId: updatedProd._id, quantity: qty, stock: updatedProd.stock });

      orderItems.push({
        product: updatedProd._id,
        name: updatedProd.name,
        brand: updatedProd.brand,
        unit: updatedProd.unit,
        image: updatedProd.image,
        price: updatedProd.price,
        mrp: updatedProd.mrp || updatedProd.price,
        quantity: qty,
        lineTotal: Number((updatedProd.price * qty).toFixed(2)),
      });
    }

    const safePaymentMethod = ALLOWED_PAYMENTS.includes(paymentMethod)
      ? paymentMethod
      : 'Cash on Delivery';

    const order = await Order.create({
      orderNumber: await generateOrderNumber(),
      user: user._id,
      customerName: priced.cleanName,
      phone: priced.cleanPhone,
      deliveryAddress: {
        label: priced.addrObj.label || 'Home',
        recipientName: priced.addrObj.recipientName || priced.cleanName,
        phone: priced.addrObj.phone || priced.cleanPhone,
        street: String(priced.addrObj.street).trim(),
        landmark: priced.addrObj.landmark || '',
        city: priced.addrObj.city || '',
        state: priced.addrObj.state || '',
        pincode: priced.addrObj.pincode || '',
      },
      deliveryInstructions: String(deliveryInstructions || '').trim(),
      paymentMethod: safePaymentMethod,
      paymentStatus,
      paymentDetails,
      items: orderItems,
      subtotal: priced.subtotal,
      productDiscount: priced.productDiscount,
      couponCode: priced.appliedCoupon ? priced.appliedCoupon.code : null,
      couponDiscount: priced.couponDiscount,
      deliveryFee: priced.deliveryFee,
      taxAmount: 0,
      totalAmount: priced.totalAmount,
      deliveryPayout: Math.max(25, Math.round(priced.totalAmount * 0.05) + 15),
      status: paymentStatus === 'Paid' ? 'Confirmed' : 'Order Placed',
      statusHistory: [
        {
          status: 'Order Placed',
          timestamp: new Date(),
          note: 'Order received and confirmed against store inventory.',
        },
        ...(paymentStatus === 'Paid'
          ? [
              {
                status: 'Confirmed',
                timestamp: new Date(),
                note: `Online payment verified (${paymentDetails.transactionId || 'verified'}).`,
              },
            ]
          : []),
      ],
      ...(idempotencyKey ? { idempotencyKey: String(idempotencyKey) } : {}),
    });

    if (priced.appliedCoupon) {
      await Coupon.findByIdAndUpdate(priced.appliedCoupon._id, { $inc: { usedCount: 1 } });
    }

    await User.updateOne({ _id: user._id }, { $set: { cart: [] } });

    if (io) {
      io.emit('order:created', {
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
        status: order.status,
        totalAmount: order.totalAmount,
      });
      for (const dec of decremented) {
        io.emit('inventory:updated', {
          productId: dec.productId.toString(),
          stock: dec.stock,
        });
      }
    }

    return { ok: true, status: 201, duplicatePrevented: false, order };
  } catch (err) {
    await rollbackStock();
    throw err;
  }
}

export async function createOrder(req, res, next) {
  try {
    const result = await commitVerifiedOrder({
      user: req.user,
      io: req.app.get('io'),
      items: req.body.items,
      customerName: req.body.customerName,
      phone: req.body.phone,
      deliveryAddress: req.body.deliveryAddress,
      deliveryInstructions: req.body.deliveryInstructions,
      paymentMethod: req.body.paymentMethod || 'Cash on Delivery',
      paymentStatus: 'Pending',
      couponCode: req.body.couponCode,
      idempotencyKey: req.body.idempotencyKey,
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

export async function getMyOrders(req, res, next) {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
    return res.json({ success: true, orders });
  } catch (err) {
    return next(err);
  }
}

export async function getOrderById(req, res, next) {
  try {
    const identifier = req.params.id;
    const query = mongoose.Types.ObjectId.isValid(identifier)
      ? { _id: identifier }
      : { orderNumber: identifier.toUpperCase() };

    const order = await Order.findOne(query).lean();
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const isOwner = order.user && req.user && order.user.toString() === req.user._id.toString();
    const isAdmin = req.user && req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this order.',
      });
    }

    return res.json({ success: true, order });
  } catch (err) {
    return next(err);
  }
}

export async function cancelOrder(req, res, next) {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const isOwner = order.user && req.user && order.user.toString() === req.user._id.toString();
    const isAdmin = req.user && req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this order.' });
    }

    if (['Out for Delivery', 'Delivered', 'Cancelled'].includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: `Orders in "${order.status}" state cannot be cancelled.`,
      });
    }

    const io = req.app.get('io');
    for (const item of order.items) {
      const updatedProd = await Product.findByIdAndUpdate(
        item.product,
        { $inc: { stock: item.quantity, salesCount: -item.quantity } },
        { new: true }
      );
      if (updatedProd) {
        updatedProd.stockHistory.unshift({
          delta: item.quantity,
          previousStock: updatedProd.stock - item.quantity,
          newStock: updatedProd.stock,
          reason: `Order ${order.orderNumber} cancelled`,
          changedBy: req.user?.email || 'customer',
        });
        await updatedProd.save();
        if (io) {
          io.emit('inventory:updated', {
            productId: updatedProd._id.toString(),
            stock: updatedProd.stock,
          });
        }
      }
    }

    const refunded = order.paymentStatus === 'Paid';
    if (refunded) {
      order.paymentStatus = 'Refunded';
    }

    order.status = 'Cancelled';
    order.statusHistory.push({
      status: 'Cancelled',
      timestamp: new Date(),
      note: refunded
        ? 'Cancelled and refund initiated for verified online payment.'
        : isAdmin
        ? 'Cancelled by store administrator.'
        : 'Cancelled by customer.',
    });
    await order.save();

    if (io) {
      io.to(`order:${order._id.toString()}`).emit('order:updated', {
        orderId: order._id.toString(),
        status: order.status,
        statusHistory: order.statusHistory,
      });
      io.emit('order:updated', {
        orderId: order._id.toString(),
        status: order.status,
      });
    }

    return res.json({ success: true, order });
  } catch (err) {
    return next(err);
  }
}
