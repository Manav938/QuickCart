import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { StoreSetting, getStoreSettings } from '../models/StoreSetting.js';
import { signToken } from '../middleware/auth.js';
import { sanitizeUser } from './authController.js';
import { attachProductComputedFields } from '../utils/unitPrice.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, '..', '..', 'uploads');

const ORDER_STATUSES = [
  'Order Placed',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Picked Up',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const PENDING_STATUSES = new Set([
  'Order Placed',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Picked Up',
  'Out for Delivery',
]);

export async function adminLogin(req, res, next) {
  try {
    const { username, email, identifier, password } = req.body;
    const rawId = String(identifier || username || email || '').trim().toLowerCase();

    if (!rawId || !password) {
      return res.status(400).json({ success: false, message: 'Username/email and password are required.' });
    }

    const adminUser = await User.findOne({
      role: 'admin',
      $or: [{ username: rawId }, { email: rawId }],
    });

    if (!adminUser) {
      return res.status(401).json({ success: false, message: 'Invalid administrator credentials.' });
    }

    const ok = await bcrypt.compare(String(password), adminUser.passwordHash);
    if (!ok) {
      return res.status(401).json({ success: false, message: 'Invalid administrator credentials.' });
    }

    const token = signToken(adminUser);
    return res.json({
      success: true,
      token,
      user: sanitizeUser(adminUser),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAdminStats(_req, res, next) {
  try {
    const [products, orders, customers] = await Promise.all([
      Product.find({}).lean(),
      Order.find({}).sort({ createdAt: -1 }).lean(),
      User.find({ role: 'customer' }).select('name email createdAt isActive').sort({ createdAt: -1 }).lean(),
    ]);

    const activeProducts = products.filter((p) => p.isActive);
    const lowStockProducts = products
      .filter((p) => p.stock > 0 && p.stock <= 5)
      .map(attachProductComputedFields);
    const outOfStockProducts = products
      .filter((p) => p.stock === 0)
      .map(attachProductComputedFields);

    const nonCancelledOrders = orders.filter((o) => o.status !== 'Cancelled');
    const pendingOrdersCount = orders.filter((o) => PENDING_STATUSES.has(o.status)).length;
    const completedOrdersCount = orders.filter((o) => o.status === 'Delivered').length;

    const totalRevenue = Number(
      nonCancelledOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0).toFixed(2)
    );

    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const weeklyRevenue = Number(
      nonCancelledOrders
        .filter((o) => new Date(o.createdAt) >= sevenDaysAgo)
        .reduce((s, o) => s + (o.totalAmount || 0), 0)
        .toFixed(2)
    );
    const monthlyRevenue = Number(
      nonCancelledOrders
        .filter((o) => new Date(o.createdAt) >= monthStart)
        .reduce((s, o) => s + (o.totalAmount || 0), 0)
        .toFixed(2)
    );

    // Daily, weekly, and monthly aggregations from real orders
    const dailyMap = new Map();
    const monthlyMap = new Map();
    for (const order of nonCancelledOrders) {
      const dt = new Date(order.createdAt);
      const dateKey = dt.toISOString().slice(0, 10);
      const prevD = dailyMap.get(dateKey) || { date: dateKey, revenue: 0, orders: 0 };
      prevD.revenue = Number((prevD.revenue + order.totalAmount).toFixed(2));
      prevD.orders += 1;
      dailyMap.set(dateKey, prevD);

      const monthKey = dt.toISOString().slice(0, 7);
      const prevM = monthlyMap.get(monthKey) || { month: monthKey, revenue: 0, orders: 0 };
      prevM.revenue = Number((prevM.revenue + order.totalAmount).toFixed(2));
      prevM.orders += 1;
      monthlyMap.set(monthKey, prevM);
    }
    const salesOverTime = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));
    const monthlySales = [...monthlyMap.values()].sort((a, b) => a.month.localeCompare(b.month));

    // Customer growth grouped by YYYY-MM
    const growthMap = new Map();
    for (const c of customers) {
      const mKey = new Date(c.createdAt).toISOString().slice(0, 7);
      growthMap.set(mKey, (growthMap.get(mKey) || 0) + 1);
    }
    const customerGrowth = [...growthMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, count]) => ({ month, count }));

    // Category breakdown & top selling products from real orders
    const productCatMap = new Map(products.map((p) => [p._id.toString(), p.category]));
    const catStatsMap = new Map();
    const prodSalesMap = new Map();

    for (const order of nonCancelledOrders) {
      for (const item of order.items || []) {
        const pid = item.product?.toString();
        const cat = productCatMap.get(pid) || 'Other';
        const cPrev = catStatsMap.get(cat) || { category: cat, revenue: 0, units: 0 };
        cPrev.revenue = Number((cPrev.revenue + item.lineTotal).toFixed(2));
        cPrev.units += item.quantity;
        catStatsMap.set(cat, cPrev);

        const pPrev = prodSalesMap.get(pid) || {
          productId: pid,
          name: item.name,
          unit: item.unit,
          unitsSold: 0,
          revenue: 0,
        };
        pPrev.unitsSold += item.quantity;
        pPrev.revenue = Number((pPrev.revenue + item.lineTotal).toFixed(2));
        prodSalesMap.set(pid, pPrev);
      }
    }

    const categoryBreakdown = [...catStatsMap.values()].sort((a, b) => b.revenue - a.revenue);
    const topSellingProducts = [...prodSalesMap.values()]
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 8);

    const statusCounts = ORDER_STATUSES.reduce((acc, s) => {
      acc[s] = orders.filter((o) => o.status === s).length;
      return acc;
    }, {});

    // Recent customer activity feed (signups + orders)
    const recentCustomerActivity = [
      ...customers.slice(0, 5).map((c) => ({
        type: 'signup',
        title: `${c.name} joined`,
        detail: c.email,
        timestamp: c.createdAt,
      })),
      ...orders.slice(0, 6).map((o) => ({
        type: 'order',
        title: `${o.customerName} placed ${o.orderNumber}`,
        detail: `${o.status} · ₹${o.totalAmount}`,
        timestamp: o.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 8);

    return res.json({
      success: true,
      stats: {
        totalProducts: products.length,
        activeProducts: activeProducts.length,
        totalOrders: orders.length,
        nonCancelledOrders: nonCancelledOrders.length,
        pendingOrdersCount,
        completedOrdersCount,
        totalRevenue,
        weeklyRevenue,
        monthlyRevenue,
        averageOrderValue:
          nonCancelledOrders.length > 0
            ? Number((totalRevenue / nonCancelledOrders.length).toFixed(2))
            : 0,
        customersCount: customers.length,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        lowStockProducts,
        outOfStockProducts,
        recentOrders: orders.slice(0, 8),
        recentCustomerActivity,
        salesOverTime,
        monthlySales,
        customerGrowth,
        categoryBreakdown,
        topSellingProducts,
        statusCounts,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listAdminOrders(req, res, next) {
  try {
    const { status = '', search = '', from = '', to = '', page = 1, limit = 30 } = req.query;
    const filter = {};
    if (status && status !== 'All') {
      filter.status = status;
    }
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }
    if (search && String(search).trim()) {
      const q = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const rx = new RegExp(q, 'i');
      filter.$or = [{ orderNumber: rx }, { customerName: rx }, { phone: rx }];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 30));
    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Order.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      orders,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateOrderStatus(req, res, next) {
  try {
    const { status, note = '' } = req.body;
    if (!ORDER_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${ORDER_STATUSES.join(', ')}`,
      });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const previousStatus = order.status;
    if (previousStatus === status) {
      return res.json({ success: true, order });
    }

    const io = req.app.get('io');

    if (status === 'Cancelled' && previousStatus !== 'Cancelled') {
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
            reason: `Admin cancelled order ${order.orderNumber}`,
            changedBy: req.user?.email || 'admin',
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
    }

    order.status = status;
    order.statusHistory.push({
      status,
      timestamp: new Date(),
      note: note ? String(note).trim() : `Status updated to ${status} by store team.`,
    });

    if (status === 'Delivered' && order.paymentStatus !== 'Paid') {
      order.paymentStatus = 'Paid';
    } else if (status === 'Cancelled' && order.paymentStatus === 'Paid') {
      order.paymentStatus = 'Refunded';
    }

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

export async function getInventory(_req, res, next) {
  try {
    const products = await Product.find({}).sort({ stock: 1, name: 1 }).lean();
    return res.json({
      success: true,
      inventory: products.map(attachProductComputedFields),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateInventoryStock(req, res, next) {
  try {
    const { stock, reason = 'Manual inventory adjustment' } = req.body;
    const numericStock = Number(stock);
    if (!Number.isFinite(numericStock) || numericStock < 0) {
      return res.status(400).json({ success: false, message: 'Stock must be 0 or greater.' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const previousStock = product.stock;
    const nextStock = Math.floor(numericStock);
    product.stock = nextStock;
    product.stockHistory.unshift({
      delta: nextStock - previousStock,
      previousStock,
      newStock: nextStock,
      reason: String(reason).trim(),
      changedBy: req.user?.email || 'admin',
    });

    await product.save();
    const io = req.app.get('io');
    if (io) io.emit('inventory:updated', { productId: product._id.toString(), stock: product.stock });

    return res.json({
      success: true,
      product: attachProductComputedFields(product),
    });
  } catch (err) {
    return next(err);
  }
}

export async function listCustomers(req, res, next) {
  try {
    const { search = '', status = 'all' } = req.query;
    const filter = { role: 'customer' };
    if (status === 'active') filter.isActive = { $ne: false };
    if (status === 'disabled') filter.isActive = false;
    if (search && String(search).trim()) {
      const q = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const rx = new RegExp(q, 'i');
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }

    const [customers, orders] = await Promise.all([
      User.find(filter).select('-passwordHash').sort({ createdAt: -1 }).lean(),
      Order.find({ status: { $ne: 'Cancelled' } }).select('user totalAmount createdAt').lean(),
    ]);

    const orderStats = new Map();
    for (const order of orders) {
      if (!order.user) continue;
      const uid = order.user.toString();
      const prev = orderStats.get(uid) || { orderCount: 0, totalSpent: 0, lastOrderAt: null };
      prev.orderCount += 1;
      prev.totalSpent = Number((prev.totalSpent + order.totalAmount).toFixed(2));
      if (!prev.lastOrderAt || new Date(order.createdAt) > new Date(prev.lastOrderAt)) {
        prev.lastOrderAt = order.createdAt;
      }
      orderStats.set(uid, prev);
    }

    const result = customers.map((c) => {
      const st = orderStats.get(c._id.toString()) || { orderCount: 0, totalSpent: 0, lastOrderAt: null };
      return {
        _id: c._id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        isActive: c.isActive !== false,
        monthlyBudget: c.monthlyBudget || 0,
        createdAt: c.createdAt,
        addressCount: c.addresses?.length || 0,
        ...st,
      };
    });

    return res.json({ success: true, customers: result });
  } catch (err) {
    return next(err);
  }
}

export async function getCustomerById(req, res, next) {
  try {
    const customer = await User.findOne({ _id: req.params.id, role: 'customer' })
      .select('-passwordHash')
      .lean();
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }
    const orders = await Order.find({ user: customer._id }).sort({ createdAt: -1 }).lean();
    return res.json({
      success: true,
      customer: { ...customer, isActive: customer.isActive !== false },
      orders,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateCustomerStatus(req, res, next) {
  try {
    const customer = await User.findOne({ _id: req.params.id, role: 'customer' });
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }
    if (req.body.isActive !== undefined) {
      customer.isActive = Boolean(req.body.isActive);
    }
    if (req.body.monthlyBudget !== undefined) {
      customer.monthlyBudget = Math.max(0, Number(req.body.monthlyBudget) || 0);
    }
    await customer.save();
    return res.json({
      success: true,
      customer: sanitizeUser(customer),
    });
  } catch (err) {
    return next(err);
  }
}

export async function listDeliveryPartners(_req, res, next) {
  try {
    const [partners, orders] = await Promise.all([
      User.find({ role: 'delivery' }).select('name email phone isActive isAvailable createdAt').lean(),
      Order.find({ assignedDeliveryPartner: { $ne: null } })
        .select('assignedDeliveryPartner status')
        .lean(),
    ]);

    const counts = new Map();
    for (const o of orders) {
      const pid = o.assignedDeliveryPartner.toString();
      const prev = counts.get(pid) || { activeCount: 0, completedCount: 0 };
      if (o.status === 'Delivered') prev.completedCount += 1;
      else if (o.status !== 'Cancelled') prev.activeCount += 1;
      counts.set(pid, prev);
    }

    return res.json({
      success: true,
      partners: partners.map((p) => ({
        ...p,
        isActive: p.isActive !== false,
        isAvailable: p.isAvailable !== false,
        ...(counts.get(p._id.toString()) || { activeCount: 0, completedCount: 0 }),
      })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createDeliveryPartner(req, res, next) {
  try {
    const { name, email, phone = '', password } = req.body;
    if (!name || !email || !password || String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Name, valid email, and password (6+ chars) are required.',
      });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }
    const passwordHash = await bcrypt.hash(String(password), 10);
    const partner = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      passwordHash,
      role: 'delivery',
      isActive: true,
    });
    return res.status(201).json({ success: true, partner: sanitizeUser(partner) });
  } catch (err) {
    return next(err);
  }
}

export async function assignDeliveryPartner(req, res, next) {
  try {
    const { deliveryPartnerId } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (!deliveryPartnerId) {
      order.assignedDeliveryPartner = null;
      order.deliveryPartnerName = '';
      order.deliveryPartnerPhone = '';
      await order.save();
      return res.json({ success: true, order });
    }

    const partner = await User.findOne({ _id: deliveryPartnerId, role: 'delivery' });
    if (!partner) {
      return res.status(404).json({ success: false, message: 'Delivery partner not found.' });
    }

    order.assignedDeliveryPartner = partner._id;
    order.deliveryPartnerName = partner.name;
    order.deliveryPartnerPhone = partner.phone || '';
    order.deliveryAccepted = false;
    order.acceptedAt = null;
    if (['Order Placed', 'Confirmed', 'Preparing'].includes(order.status)) {
      order.status = 'Ready for Pickup';
    }
    order.statusHistory.push({
      status: order.status,
      timestamp: new Date(),
      note: `Assigned to delivery partner ${partner.name}.`,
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

export async function listAllReviews(req, res, next) {
  try {
    const { minRating = '', search = '' } = req.query;
    const products = await Product.find({ 'reviews.0': { $exists: true } })
      .select('name category brand image rating reviewCount reviews')
      .lean();

    const flattened = [];
    const q = String(search || '').trim().toLowerCase();
    const minR = Number(minRating) || 0;

    for (const prod of products) {
      for (const rev of prod.reviews || []) {
        if (minR && rev.rating < minR) continue;
        if (
          q &&
          !prod.name.toLowerCase().includes(q) &&
          !(rev.authorName || '').toLowerCase().includes(q) &&
          !(rev.comment || '').toLowerCase().includes(q)
        ) {
          continue;
        }
        flattened.push({
          _id: rev._id,
          productId: prod._id,
          productName: prod.name,
          productImage: prod.image,
          productCategory: prod.category,
          authorName: rev.authorName,
          rating: rev.rating,
          comment: rev.comment,
          createdAt: rev.createdAt,
        });
      }
    }

    flattened.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return res.json({ success: true, reviews: flattened });
  } catch (err) {
    return next(err);
  }
}

export async function deleteProductReview(req, res, next) {
  try {
    const { productId, reviewId } = req.params;
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    const rev = product.reviews.id(reviewId);
    if (!rev) {
      return res.status(404).json({ success: false, message: 'Review not found.' });
    }
    rev.deleteOne();
    product.reviewCount = product.reviews.length;
    product.rating =
      product.reviews.length > 0
        ? Number((product.reviews.reduce((s, r) => s + r.rating, 0) / product.reviews.length).toFixed(1))
        : 4.3;
    await product.save();
    return res.json({ success: true, message: 'Review removed.' });
  } catch (err) {
    return next(err);
  }
}

export async function getAdminNotifications(_req, res, next) {
  try {
    const [recentOrders, lowStock] = await Promise.all([
      Order.find({}).sort({ createdAt: -1 }).limit(10).lean(),
      Product.find({ stock: { $lte: 5 } }).select('name stock category').sort({ stock: 1 }).lean(),
    ]);

    const notifications = [
      ...lowStock.map((p) => ({
        id: `stock-${p._id}`,
        kind: p.stock === 0 ? 'out_of_stock' : 'low_stock',
        title: p.stock === 0 ? `${p.name} is out of stock` : `${p.name} is low on stock (${p.stock} left)`,
        detail: `Aisle: ${p.category}`,
        link: '/admin/inventory',
        timestamp: new Date(),
      })),
      ...recentOrders.map((o) => ({
        id: `order-${o._id}`,
        kind: o.status === 'Cancelled' ? 'cancelled' : 'order',
        title: `Order ${o.orderNumber} (${o.status})`,
        detail: `${o.customerName} · ₹${o.totalAmount} · ${o.paymentMethod}`,
        link: '/admin/orders',
        timestamp: o.updatedAt || o.createdAt,
      })),
    ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    return res.json({ success: true, notifications });
  } catch (err) {
    return next(err);
  }
}

export async function getAdminSettings(_req, res, next) {
  try {
    const settings = await getStoreSettings();
    return res.json({ success: true, settings });
  } catch (err) {
    return next(err);
  }
}

export async function updateAdminSettings(req, res, next) {
  try {
    const allowed = [
      'storeName',
      'tagline',
      'supportEmail',
      'supportPhone',
      'freeDeliveryThreshold',
      'flatDeliveryFee',
      'announcementText',
    ];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        if (key === 'freeDeliveryThreshold' || key === 'flatDeliveryFee') {
          const num = Number(req.body[key]);
          if (!Number.isFinite(num) || num < 0) {
            return res.status(400).json({ success: false, message: `${key} must be 0 or greater.` });
          }
          updates[key] = num;
        } else {
          updates[key] = String(req.body[key]).trim();
        }
      }
    }

    const settings = await StoreSetting.findOneAndUpdate(
      { singletonKey: 'default' },
      { $set: updates },
      { upsert: true, new: true }
    );

    return res.json({ success: true, settings });
  } catch (err) {
    return next(err);
  }
}

export async function uploadAdminImage(req, res, next) {
  try {
    const { dataUrl, filename = 'image.png' } = req.body;
    if (!dataUrl || typeof dataUrl !== 'string') {
      return res.status(400).json({ success: false, message: 'Image payload is required.' });
    }
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i.exec(dataUrl);
    if (!match) {
      return res.status(400).json({
        success: false,
        message: 'Only PNG, JPG, or WebP images are supported.',
      });
    }

    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 3 * 1024 * 1024) {
      return res.status(400).json({ success: false, message: 'Image must be 3 MB or smaller.' });
    }

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const safeBase = path
      .basename(String(filename), path.extname(String(filename)))
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .slice(0, 32) || 'asset';
    const outName = `${safeBase}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, outName), buffer);

    return res.status(201).json({
      success: true,
      url: `/uploads/${outName}`,
    });
  } catch (err) {
    return next(err);
  }
}
