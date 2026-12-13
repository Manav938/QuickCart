import { Order } from '../models/Order.js';
import { ServiceArea } from '../models/ServiceArea.js';
import { StoreSetting, getStoreSettings } from '../models/StoreSetting.js';
import { User } from '../models/User.js';

const ACTIVE_STATUSES = ['Order Placed', 'Confirmed', 'Preparing', 'Ready for Pickup', 'Picked Up', 'Out for Delivery'];

const PARTNER_TRANSITIONS = {
  'Ready for Pickup': ['Picked Up', 'Out for Delivery'],
  'Picked Up': ['Out for Delivery'],
  'Out for Delivery': ['Delivered'],
};

function sanitizePartnerOrder(order, isAuthorizedForContact) {
  if (isAuthorizedForContact) return order;
  return {
    ...order,
    phone: order.phone ? `••••••${order.phone.slice(-4)}` : '',
    deliveryAddress: {
      city: order.deliveryAddress?.city || '',
      pincode: order.deliveryAddress?.pincode || '',
      street: order.deliveryAddress?.street ? 'Accepted to reveal full street address' : '',
    },
  };
}

export async function checkDeliveryAvailability(req, res, next) {
  try {
    const pincode = String(req.query.pincode || '').trim();
    const city = String(req.query.city || '').trim();

    if (!pincode && !city) {
      return res.status(400).json({
        success: false,
        message: 'Enter a pincode or city name to check delivery availability.',
      });
    }

    const filter = { isActive: true };
    if (pincode) {
      filter.pincode = pincode;
    } else {
      filter.city = new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    }

    const area = await ServiceArea.findOne(filter).lean();
    if (!area) {
      return res.json({
        success: true,
        available: false,
        pincode: pincode || null,
        message: pincode
          ? `Delivery is not currently available in pincode ${pincode}.`
          : `Delivery is not currently available in ${city}.`,
      });
    }

    return res.json({
      success: true,
      available: true,
      area,
      message: `Delivering to ${area.areaName}, ${area.city} (${area.pincode}) in ${area.estimatedWindow}.`,
    });
  } catch (err) {
    return next(err);
  }
}

export async function listServiceAreas(_req, res, next) {
  try {
    const areas = await ServiceArea.find({ isActive: true }).sort({ city: 1, pincode: 1 }).lean();
    return res.json({ success: true, areas });
  } catch (err) {
    return next(err);
  }
}

export async function createServiceArea(req, res, next) {
  try {
    const { pincode, areaName, city, estimatedWindow = '30–45 mins' } = req.body;
    if (!pincode || !areaName || !city) {
      return res.status(400).json({
        success: false,
        message: 'Pincode, area name, and city are required.',
      });
    }
    const cleanPin = String(pincode).trim();
    const existing = await ServiceArea.findOne({ pincode: cleanPin });
    if (existing) {
      return res.status(409).json({ success: false, message: 'This pincode already exists.' });
    }
    const area = await ServiceArea.create({
      pincode: cleanPin,
      areaName: String(areaName).trim(),
      city: String(city).trim(),
      estimatedWindow: String(estimatedWindow).trim(),
      isActive: true,
    });
    return res.status(201).json({ success: true, area });
  } catch (err) {
    return next(err);
  }
}

export async function deleteServiceArea(req, res, next) {
  try {
    const area = await ServiceArea.findByIdAndDelete(req.params.id);
    if (!area) return res.status(404).json({ success: false, message: 'Service area not found.' });
    return res.json({ success: true, message: 'Service area removed.' });
  } catch (err) {
    return next(err);
  }
}

export async function toggleAvailability(req, res, next) {
  try {
    const nextState = req.body.isAvailable !== undefined ? Boolean(req.body.isAvailable) : !(req.user.isAvailable !== false);
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { isAvailable: nextState } },
      { new: true }
    ).select('-passwordHash');
    return res.json({ success: true, isAvailable: updated.isAvailable !== false });
  } catch (err) {
    return next(err);
  }
}

export async function getDeliveryDashboard(req, res, next) {
  try {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [myOrders, availableCount] = await Promise.all([
      Order.find({ assignedDeliveryPartner: req.user._id }).sort({ updatedAt: -1 }).lean(),
      Order.countDocuments({ assignedDeliveryPartner: null, status: 'Ready for Pickup' }),
    ]);

    const todayAssigned = myOrders.filter((o) => new Date(o.createdAt) >= todayStart).length;
    const pendingDeliveries = myOrders.filter((o) =>
      ['Order Placed', 'Confirmed', 'Preparing', 'Ready for Pickup'].includes(o.status)
    ).length;
    const acceptedOrders = myOrders.filter((o) => o.deliveryAccepted && ACTIVE_STATUSES.includes(o.status)).length;
    const activeDeliveries = myOrders.filter((o) =>
      ['Ready for Pickup', 'Picked Up', 'Out for Delivery'].includes(o.status)
    ).length;
    const completedDeliveries = myOrders.filter((o) => o.status === 'Delivered');
    const cancelledDeliveries = myOrders.filter((o) => o.status === 'Cancelled').length;

    const calcSum = (list) => Number(list.reduce((s, o) => s + (o.deliveryPayout || 30), 0).toFixed(2));
    const todayEarnings = calcSum(completedDeliveries.filter((o) => new Date(o.deliveredAt || o.updatedAt) >= todayStart));
    const weeklyEarnings = calcSum(completedDeliveries.filter((o) => new Date(o.deliveredAt || o.updatedAt) >= weekStart));
    const monthlyEarnings = calcSum(completedDeliveries.filter((o) => new Date(o.deliveredAt || o.updatedAt) >= monthStart));

    const completionRate =
      myOrders.length > 0 ? Math.round((completedDeliveries.length / myOrders.length) * 100) : 100;

    return res.json({
      success: true,
      stats: {
        isAvailable: req.user.isAvailable !== false,
        availablePoolCount: availableCount,
        todayAssigned,
        pendingDeliveries,
        acceptedOrders,
        activeDeliveries,
        completedCount: completedDeliveries.length,
        cancelledCount: cancelledDeliveries,
        todayEarnings,
        weeklyEarnings,
        monthlyEarnings,
        completionRate,
        recentActivity: myOrders.slice(0, 6),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listDeliveryOrders(req, res, next) {
  try {
    const { scope = 'all', search = '' } = req.query;
    let query = {};

    if (scope === 'available') {
      query = { assignedDeliveryPartner: null, status: 'Ready for Pickup' };
    } else if (scope === 'assigned') {
      query = { assignedDeliveryPartner: req.user._id, status: { $in: ACTIVE_STATUSES } };
    } else if (scope === 'active') {
      query = {
        assignedDeliveryPartner: req.user._id,
        status: { $in: ['Ready for Pickup', 'Picked Up', 'Out for Delivery'] },
      };
    } else if (scope === 'completed') {
      query = { assignedDeliveryPartner: req.user._id, status: 'Delivered' };
    } else if (scope === 'history') {
      query = { assignedDeliveryPartner: req.user._id, status: { $in: ['Delivered', 'Cancelled'] } };
    } else {
      query = {
        $or: [
          { assignedDeliveryPartner: req.user._id },
          { assignedDeliveryPartner: null, status: 'Ready for Pickup' },
        ],
      };
    }

    if (search && String(search).trim()) {
      const q = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const rx = new RegExp(q, 'i');
      query = { $and: [query, { $or: [{ orderNumber: rx }, { customerName: rx }, { 'deliveryAddress.pincode': rx }] }] };
    }

    const orders = await Order.find(query).sort({ updatedAt: -1 }).lean();
    const mapped = orders.map((o) => {
      const isMine = o.assignedDeliveryPartner?.toString() === req.user._id.toString() || req.user.role === 'admin';
      return sanitizePartnerOrder(o, isMine);
    });

    return res.json({ success: true, orders: mapped });
  } catch (err) {
    return next(err);
  }
}

export async function getDeliveryOrderById(req, res, next) {
  try {
    const order = await Order.findById(req.params.id).lean();
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    const isMine = order.assignedDeliveryPartner?.toString() === req.user._id.toString();
    const isAvailable = !order.assignedDeliveryPartner && order.status === 'Ready for Pickup';
    if (req.user.role !== 'admin' && !isMine && !isAvailable) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this delivery.' });
    }

    const settings = await getStoreSettings();
    return res.json({
      success: true,
      order: sanitizePartnerOrder(order, isMine || req.user.role === 'admin'),
      pickupStore: {
        name: settings.storeName || 'QuickCart Store',
        address: 'QuickCart Central Market Counter, Deccan Gymkhana, Pune 411004',
        phone: settings.supportPhone || '9876543210',
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function acceptDeliveryOrder(req, res, next) {
  try {
    // Concurrency-safe atomic claim if unassigned or already assigned to this partner
    const updated = await Order.findOneAndUpdate(
      {
        _id: req.params.id,
        status: { $in: ['Order Placed', 'Confirmed', 'Preparing', 'Ready for Pickup'] },
        $or: [{ assignedDeliveryPartner: null }, { assignedDeliveryPartner: req.user._id }],
      },
      {
        $set: {
          assignedDeliveryPartner: req.user._id,
          deliveryPartnerName: req.user.name,
          deliveryPartnerPhone: req.user.phone || '',
          deliveryAccepted: true,
          acceptedAt: new Date(),
        },
        $push: {
          statusHistory: {
            status: 'Ready for Pickup',
            timestamp: new Date(),
            note: `Delivery assignment accepted by ${req.user.name}.`,
          },
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: 'Order was already claimed by another partner or is no longer available.',
      });
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`order:${updated._id.toString()}`).emit('order:updated', {
        orderId: updated._id.toString(),
        status: updated.status,
        statusHistory: updated.statusHistory,
        deliveryPartnerName: updated.deliveryPartnerName,
        deliveryPartnerPhone: updated.deliveryPartnerPhone,
      });
      io.emit('order:updated', { orderId: updated._id.toString(), status: updated.status });
    }

    return res.json({ success: true, order: updated });
  } catch (err) {
    return next(err);
  }
}

export async function rejectDeliveryOrder(req, res, next) {
  try {
    const { reason = 'Partner unavailable for this slot' } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    if (order.assignedDeliveryPartner?.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'You are not assigned to this order.' });
    }
    if (['Picked Up', 'Out for Delivery', 'Delivered', 'Cancelled'].includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot reject an order already in "${order.status}" state.`,
      });
    }

    order.assignedDeliveryPartner = null;
    order.deliveryPartnerName = '';
    order.deliveryPartnerPhone = '';
    order.deliveryAccepted = false;
    order.acceptedAt = null;
    order.statusHistory.push({
      status: order.status,
      timestamp: new Date(),
      note: `Assignment declined by ${req.user.name}: ${String(reason).trim()}`,
    });
    await order.save();

    const io = req.app.get('io');
    if (io) {
      io.emit('order:updated', { orderId: order._id.toString(), status: order.status });
    }

    return res.json({ success: true, order });
  } catch (err) {
    return next(err);
  }
}

export async function updateDeliveryStatus(req, res, next) {
  try {
    const { status, note = '' } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const isAssigned =
      order.assignedDeliveryPartner &&
      order.assignedDeliveryPartner.toString() === req.user._id.toString();
    const isUnassignedPickup = !order.assignedDeliveryPartner && order.status === 'Ready for Pickup';

    if (req.user.role !== 'admin' && !isAssigned && !isUnassignedPickup) {
      return res.status(403).json({
        success: false,
        message: 'This order is assigned to another delivery partner.',
      });
    }

    const allowedNext = PARTNER_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot transition order from "${order.status}" to "${status}".`,
      });
    }

    if (!order.assignedDeliveryPartner && req.user.role === 'delivery') {
      order.assignedDeliveryPartner = req.user._id;
      order.deliveryPartnerName = req.user.name;
      order.deliveryPartnerPhone = req.user.phone || '';
      order.deliveryAccepted = true;
      order.acceptedAt = order.acceptedAt || new Date();
    }

    order.status = status;
    if (status === 'Picked Up') {
      order.pickedUpAt = new Date();
    }
    if (status === 'Delivered') {
      order.deliveredAt = new Date();
      order.deliveryPayoutStatus = 'Settled';
      if (order.paymentStatus !== 'Paid') {
        order.paymentStatus = 'Paid';
      }
    }

    order.statusHistory.push({
      status,
      timestamp: new Date(),
      note:
        note ||
        (status === 'Picked Up'
          ? `Package collected from store by ${req.user.name}.`
          : status === 'Out for Delivery'
          ? `Out for delivery with ${req.user.name}.`
          : `Delivered to customer by ${req.user.name}.`),
    });

    await order.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`order:${order._id.toString()}`).emit('order:updated', {
        orderId: order._id.toString(),
        status: order.status,
        statusHistory: order.statusHistory,
        deliveryPartnerName: order.deliveryPartnerName,
        deliveryPartnerPhone: order.deliveryPartnerPhone,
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

export async function getDeliveryEarnings(req, res, next) {
  try {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const orders = await Order.find({
      assignedDeliveryPartner: req.user._id,
      status: { $in: ['Picked Up', 'Out for Delivery', 'Delivered'] },
    })
      .sort({ deliveredAt: -1, updatedAt: -1 })
      .lean();

    const completed = orders.filter((o) => o.status === 'Delivered');
    const sum = (arr) => Number(arr.reduce((s, o) => s + (o.deliveryPayout || 30), 0).toFixed(2));

    return res.json({
      success: true,
      earnings: {
        today: sum(completed.filter((o) => new Date(o.deliveredAt || o.updatedAt) >= todayStart)),
        weekly: sum(completed.filter((o) => new Date(o.deliveredAt || o.updatedAt) >= weekStart)),
        monthly: sum(completed.filter((o) => new Date(o.deliveredAt || o.updatedAt) >= monthStart)),
        total: sum(completed),
        completedCount: completed.length,
        orders: orders.map((o) => ({
          _id: o._id,
          orderNumber: o.orderNumber,
          status: o.status,
          customerName: o.customerName,
          city: o.deliveryAddress?.city,
          pincode: o.deliveryAddress?.pincode,
          orderTotal: o.totalAmount,
          deliveryPayout: o.deliveryPayout || 30,
          deliveryPayoutStatus: o.deliveryPayoutStatus || (o.status === 'Delivered' ? 'Settled' : 'Pending'),
          date: o.deliveredAt || o.updatedAt,
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDeliveryNotifications(req, res, next) {
  try {
    const [orders, settings] = await Promise.all([
      Order.find({
        $or: [
          { assignedDeliveryPartner: req.user._id },
          { assignedDeliveryPartner: null, status: 'Ready for Pickup' },
        ],
      })
        .sort({ updatedAt: -1 })
        .limit(15)
        .lean(),
      StoreSetting.findOne({ singletonKey: 'default' }).lean(),
    ]);

    const notifications = [];
    if (settings?.announcementText) {
      notifications.push({
        id: 'store-announcement',
        kind: 'announcement',
        title: 'Store Notice',
        detail: settings.announcementText,
        link: '/delivery',
        timestamp: settings.updatedAt || new Date(),
      });
    }

    for (const o of orders) {
      const isAvailable = !o.assignedDeliveryPartner && o.status === 'Ready for Pickup';
      notifications.push({
        id: `del-${o._id}`,
        kind: o.status === 'Cancelled' ? 'cancelled' : isAvailable ? 'available' : 'assigned',
        title: isAvailable
          ? `New pickup available: ${o.orderNumber}`
          : o.status === 'Cancelled'
          ? `Order ${o.orderNumber} was cancelled`
          : `Order ${o.orderNumber} (${o.status})`,
        detail: `${o.deliveryAddress?.city || ''} ${o.deliveryAddress?.pincode || ''} · Payout ₹${o.deliveryPayout || 30}`,
        link: `/delivery/orders/${o._id}`,
        timestamp: o.updatedAt || o.createdAt,
      });
    }

    return res.json({ success: true, notifications });
  } catch (err) {
    return next(err);
  }
}
