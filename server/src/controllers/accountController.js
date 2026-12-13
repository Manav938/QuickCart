import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { attachProductComputedFields } from '../utils/unitPrice.js';
import { sanitizeUser } from './authController.js';
import { isValidObjectId } from '../middleware/validate.js';

export async function updateProfile(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    const { name, phone, monthlyBudget, currentPassword, newPassword } = req.body;
    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
      }
      user.name = String(name).trim();
    }
    if (phone !== undefined) {
      user.phone = String(phone).trim();
    }
    if (monthlyBudget !== undefined) {
      const budgetNum = Number(monthlyBudget);
      if (!Number.isFinite(budgetNum) || budgetNum < 0) {
        return res.status(400).json({ success: false, message: 'Budget must be a non-negative number.' });
      }
      user.monthlyBudget = budgetNum;
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ success: false, message: 'Current password is required to set a new password.' });
      }
      const matches = await bcrypt.compare(String(currentPassword), user.passwordHash);
      if (!matches) {
        return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
      }
      user.passwordHash = await bcrypt.hash(String(newPassword), 10);
    }

    await user.save();
    return res.json({ success: true, user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
}

// --- Addresses ---
export async function getAddresses(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('addresses');
    return res.json({ success: true, addresses: user?.addresses || [] });
  } catch (err) {
    return next(err);
  }
}

export async function addAddress(req, res, next) {
  try {
    const { label, recipientName, phone, street, landmark, city, state, pincode, isDefault } = req.body;
    if (!recipientName || !phone || !street || !city || !state || !pincode) {
      return res.status(400).json({
        success: false,
        message: 'Recipient name, phone, street, city, state, and pincode are required.',
      });
    }

    const user = await User.findById(req.user._id);
    if (isDefault || user.addresses.length === 0) {
      user.addresses.forEach((a) => {
        a.isDefault = false;
      });
    }
    user.addresses.push({
      label: label ? String(label).trim() : 'Home',
      recipientName: String(recipientName).trim(),
      phone: String(phone).trim(),
      street: String(street).trim(),
      landmark: landmark ? String(landmark).trim() : '',
      city: String(city).trim(),
      state: String(state).trim(),
      pincode: String(pincode).trim(),
      isDefault: Boolean(isDefault || user.addresses.length === 0),
    });

    await user.save();
    return res.status(201).json({ success: true, addresses: user.addresses });
  } catch (err) {
    return next(err);
  }
}

export async function updateAddress(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    const addr = user.addresses.id(req.params.addressId);
    if (!addr) {
      return res.status(404).json({ success: false, message: 'Address not found.' });
    }

    const fields = ['label', 'recipientName', 'phone', 'street', 'landmark', 'city', 'state', 'pincode'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) addr[f] = String(req.body[f]).trim();
    });

    if (req.body.isDefault) {
      user.addresses.forEach((a) => {
        a.isDefault = a._id.equals(addr._id);
      });
    }

    await user.save();
    return res.json({ success: true, addresses: user.addresses });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAddress(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    const addr = user.addresses.id(req.params.addressId);
    if (!addr) {
      return res.status(404).json({ success: false, message: 'Address not found.' });
    }
    const wasDefault = addr.isDefault;
    addr.deleteOne();
    if (wasDefault && user.addresses.length > 0) {
      user.addresses[0].isDefault = true;
    }
    await user.save();
    return res.json({ success: true, addresses: user.addresses });
  } catch (err) {
    return next(err);
  }
}

// --- Wishlist ---
export async function getWishlist(req, res, next) {
  try {
    const user = await User.findById(req.user._id).populate('wishlist');
    const items = (user?.wishlist || [])
      .filter((p) => p && p.isActive !== false)
      .map(attachProductComputedFields);
    return res.json({ success: true, wishlist: items });
  } catch (err) {
    return next(err);
  }
}

export async function toggleWishlist(req, res, next) {
  try {
    const { productId } = req.params;
    if (!isValidObjectId(productId)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID.' });
    }
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const user = await User.findById(req.user._id);
    const idx = user.wishlist.findIndex((id) => id.toString() === productId);
    let added = false;
    if (idx >= 0) {
      user.wishlist.splice(idx, 1);
    } else {
      user.wishlist.push(product._id);
      added = true;
    }
    await user.save();
    await user.populate('wishlist');
    const items = user.wishlist.filter((p) => p && p.isActive !== false).map(attachProductComputedFields);
    return res.json({ success: true, added, wishlist: items });
  } catch (err) {
    return next(err);
  }
}

export async function removeWishlistItem(req, res, next) {
  try {
    const { productId } = req.params;
    const user = await User.findById(req.user._id);
    user.wishlist = user.wishlist.filter((id) => id.toString() !== productId);
    await user.save();
    await user.populate('wishlist');
    const items = user.wishlist.filter((p) => p && p.isActive !== false).map(attachProductComputedFields);
    return res.json({ success: true, wishlist: items });
  } catch (err) {
    return next(err);
  }
}

// --- Cart (persisted on the user document) ---
function serializeCart(user) {
  const items = (user.cart || [])
    .filter((item) => item.product && item.product.isActive !== false)
    .map((item) => {
      const product = attachProductComputedFields(item.product);
      const quantity = item.quantity;
      return {
        product,
        quantity,
        lineTotal: Number((product.price * quantity).toFixed(2)),
      };
    });
  const subtotal = Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
  const productDiscount = Number(
    items
      .reduce((sum, item) => sum + Math.max(0, (item.product.mrp || item.product.price) - item.product.price) * item.quantity, 0)
      .toFixed(2)
  );
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const deliveryFee = subtotal === 0 || subtotal >= 500 ? 0 : 15;
  return {
    items,
    subtotal,
    productDiscount,
    itemCount,
    deliveryFee,
    freeDeliveryThreshold: 500,
    amountUntilFreeDelivery: subtotal === 0 ? 500 : Math.max(0, 500 - subtotal),
  };
}

async function loadCartUser(userId) {
  return User.findById(userId).populate('cart.product');
}

export async function getCart(req, res, next) {
  try {
    const user = await loadCartUser(req.user._id);
    return res.json({ success: true, cart: serializeCart(user) });
  } catch (err) {
    return next(err);
  }
}

export async function upsertCartItem(req, res, next) {
  try {
    const { productId, quantity } = req.body;
    if (!isValidObjectId(productId)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID.' });
    }
    const product = await Product.findById(productId);
    if (!product || !product.isActive) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const qty = Math.floor(Number(quantity));
    const user = await User.findById(req.user._id);
    const idx = user.cart.findIndex((item) => item.product.toString() === productId);

    if (!Number.isFinite(qty) || qty <= 0) {
      if (idx >= 0) user.cart.splice(idx, 1);
    } else {
      if (product.stock < qty) {
        return res.status(409).json({
          success: false,
          message: `Only ${product.stock} of "${product.name}" ${product.stock === 1 ? 'is' : 'are'} in stock.`,
        });
      }
      if (idx >= 0) user.cart[idx].quantity = qty;
      else user.cart.push({ product: product._id, quantity: qty });
    }

    await user.save();
    const populated = await loadCartUser(user._id);
    return res.json({ success: true, cart: serializeCart(populated) });
  } catch (err) {
    return next(err);
  }
}

export async function removeCartItem(req, res, next) {
  try {
    const { productId } = req.params;
    const user = await User.findById(req.user._id);
    user.cart = user.cart.filter((item) => item.product.toString() !== productId);
    await user.save();
    const populated = await loadCartUser(user._id);
    return res.json({ success: true, cart: serializeCart(populated) });
  } catch (err) {
    return next(err);
  }
}

export async function clearCart(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    user.cart = [];
    await user.save();
    return res.json({ success: true, cart: serializeCart(user) });
  } catch (err) {
    return next(err);
  }
}

export async function batchAddCartItems(req, res, next) {
  try {
    const { items = [], mode = 'merge' } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'No items provided to add to cart.' });
    }

    const ids = items.map((i) => i.productId).filter(isValidObjectId);
    const dbProducts = await Product.find({ _id: { $in: ids }, isActive: true });
    const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));

    const user = await User.findById(req.user._id);
    if (mode === 'replace') {
      user.cart = [];
    }

    const skipped = [];
    for (const raw of items) {
      const pid = String(raw.productId || '');
      const prod = productMap.get(pid);
      const reqQty = Math.max(1, Math.floor(Number(raw.quantity) || 1));
      if (!prod || prod.stock <= 0) {
        skipped.push(prod?.name || 'Unavailable item');
        continue;
      }

      const idx = user.cart.findIndex((c) => c.product.toString() === pid);
      const existingQty = idx >= 0 ? user.cart[idx].quantity : 0;
      const nextQty = Math.min(prod.stock, mode === 'set' ? reqQty : existingQty + reqQty);
      if (nextQty <= 0) continue;

      if (idx >= 0) user.cart[idx].quantity = nextQty;
      else user.cart.push({ product: prod._id, quantity: nextQty });
    }

    await user.save();
    const populated = await loadCartUser(user._id);
    return res.json({ success: true, cart: serializeCart(populated), skipped });
  } catch (err) {
    return next(err);
  }
}

// --- Shopping Lists ---
function serializeLists(user) {
  return (user.shoppingLists || []).map((list) => ({
    _id: list._id,
    name: list.name,
    createdAt: list.createdAt,
    updatedAt: list.updatedAt,
    items: (list.items || [])
      .filter((item) => item.product)
      .map((item) => ({
        _id: item._id,
        quantity: item.quantity,
        completed: item.completed,
        product: attachProductComputedFields(item.product),
      })),
  }));
}

export async function getShoppingLists(req, res, next) {
  try {
    const user = await User.findById(req.user._id).populate('shoppingLists.items.product');
    return res.json({ success: true, lists: serializeLists(user) });
  } catch (err) {
    return next(err);
  }
}

export async function createShoppingList(req, res, next) {
  try {
    const { name, items } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'List name is required.' });
    }
    const validItems = [];
    if (Array.isArray(items)) {
      for (const it of items) {
        if (isValidObjectId(it.productId)) {
          validItems.push({
            product: it.productId,
            quantity: Math.max(1, Number(it.quantity) || 1),
            completed: Boolean(it.completed),
          });
        }
      }
    }
    const user = await User.findById(req.user._id);
    user.shoppingLists.push({ name: String(name).trim(), items: validItems });
    await user.save();
    await user.populate('shoppingLists.items.product');
    return res.status(201).json({ success: true, lists: serializeLists(user) });
  } catch (err) {
    return next(err);
  }
}

export async function updateShoppingList(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    const list = user.shoppingLists.id(req.params.listId);
    if (!list) return res.status(404).json({ success: false, message: 'Shopping list not found.' });

    if (req.body.name !== undefined) {
      if (!String(req.body.name).trim()) {
        return res.status(400).json({ success: false, message: 'List name cannot be empty.' });
      }
      list.name = String(req.body.name).trim();
    }

    if (Array.isArray(req.body.items)) {
      list.items = req.body.items
        .filter((it) => isValidObjectId(it.productId || it.product))
        .map((it) => ({
          product: it.productId || it.product,
          quantity: Math.max(1, Number(it.quantity) || 1),
          completed: Boolean(it.completed),
        }));
    }

    await user.save();
    await user.populate('shoppingLists.items.product');
    return res.json({ success: true, lists: serializeLists(user) });
  } catch (err) {
    return next(err);
  }
}

export async function duplicateShoppingList(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    const list = user.shoppingLists.id(req.params.listId);
    if (!list) return res.status(404).json({ success: false, message: 'Shopping list not found.' });

    user.shoppingLists.push({
      name: `${list.name} (Copy)`,
      items: list.items.map((it) => ({
        product: it.product,
        quantity: it.quantity,
        completed: false,
      })),
    });

    await user.save();
    await user.populate('shoppingLists.items.product');
    return res.status(201).json({ success: true, lists: serializeLists(user) });
  } catch (err) {
    return next(err);
  }
}

export async function deleteShoppingList(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    const list = user.shoppingLists.id(req.params.listId);
    if (!list) return res.status(404).json({ success: false, message: 'Shopping list not found.' });
    list.deleteOne();
    await user.save();
    await user.populate('shoppingLists.items.product');
    return res.json({ success: true, lists: serializeLists(user) });
  } catch (err) {
    return next(err);
  }
}

export async function addShoppingListItem(req, res, next) {
  try {
    const { productId, quantity = 1 } = req.body;
    if (!isValidObjectId(productId)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID.' });
    }
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

    const user = await User.findById(req.user._id);
    const list = user.shoppingLists.id(req.params.listId);
    if (!list) return res.status(404).json({ success: false, message: 'Shopping list not found.' });

    const existing = list.items.find((it) => it.product.toString() === productId);
    if (existing) {
      existing.quantity += Math.max(1, Number(quantity) || 1);
    } else {
      list.items.push({ product: product._id, quantity: Math.max(1, Number(quantity) || 1), completed: false });
    }

    await user.save();
    await user.populate('shoppingLists.items.product');
    return res.json({ success: true, lists: serializeLists(user) });
  } catch (err) {
    return next(err);
  }
}

export async function updateShoppingListItem(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    const list = user.shoppingLists.id(req.params.listId);
    if (!list) return res.status(404).json({ success: false, message: 'Shopping list not found.' });
    const item = list.items.id(req.params.itemId);
    if (!item) return res.status(404).json({ success: false, message: 'List item not found.' });

    if (req.body.quantity !== undefined) {
      const qty = Number(req.body.quantity);
      if (qty <= 0) {
        item.deleteOne();
      } else {
        item.quantity = Math.floor(qty);
      }
    }
    if (req.body.completed !== undefined) {
      item.completed = Boolean(req.body.completed);
    }

    await user.save();
    await user.populate('shoppingLists.items.product');
    return res.json({ success: true, lists: serializeLists(user) });
  } catch (err) {
    return next(err);
  }
}

export async function removeShoppingListItem(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    const list = user.shoppingLists.id(req.params.listId);
    if (!list) return res.status(404).json({ success: false, message: 'Shopping list not found.' });
    const item = list.items.id(req.params.itemId);
    if (!item) return res.status(404).json({ success: false, message: 'List item not found.' });
    item.deleteOne();
    await user.save();
    await user.populate('shoppingLists.items.product');
    return res.json({ success: true, lists: serializeLists(user) });
  } catch (err) {
    return next(err);
  }
}

// --- Saved Smart Baskets ---
export async function getSavedBaskets(req, res, next) {
  try {
    const user = await User.findById(req.user._id).populate('savedBaskets.items.product');
    const baskets = (user.savedBaskets || []).map((b) => ({
      _id: b._id,
      name: b.name,
      budget: b.budget,
      categories: b.categories,
      preferences: b.preferences,
      totalCost: b.totalCost,
      createdAt: b.createdAt,
      items: b.items
        .filter((it) => it.product)
        .map((it) => ({
          quantity: it.quantity,
          product: attachProductComputedFields(it.product),
        })),
    }));
    return res.json({ success: true, baskets });
  } catch (err) {
    return next(err);
  }
}

export async function saveBasket(req, res, next) {
  try {
    const { name, budget, categories = [], preferences = {}, items = [] } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Basket name is required.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Basket must contain at least one item.' });
    }

    const ids = items.map((i) => i.productId).filter(isValidObjectId);
    const dbProducts = await Product.find({ _id: { $in: ids } });
    const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));

    let totalCost = 0;
    const validItems = [];
    for (const item of items) {
      const prod = productMap.get(String(item.productId));
      if (prod) {
        const qty = Math.max(1, Number(item.quantity) || 1);
        totalCost += prod.price * qty;
        validItems.push({ product: prod._id, quantity: qty });
      }
    }

    const user = await User.findById(req.user._id);
    user.savedBaskets.unshift({
      name: String(name).trim(),
      budget: Number(budget) || totalCost,
      categories,
      preferences,
      items: validItems,
      totalCost,
    });
    await user.save();
    return res.status(201).json({ success: true, savedBaskets: user.savedBaskets });
  } catch (err) {
    return next(err);
  }
}

export async function deleteSavedBasket(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    const basket = user.savedBaskets.id(req.params.basketId);
    if (!basket) return res.status(404).json({ success: false, message: 'Saved basket not found.' });
    basket.deleteOne();
    await user.save();
    return res.json({ success: true, message: 'Saved basket deleted.' });
  } catch (err) {
    return next(err);
  }
}

export async function getBudgetSummary(req, res, next) {
  try {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const orders = await Order.find({
      user: req.user._id,
      status: { $ne: 'Cancelled' },
      createdAt: { $gte: monthStart },
    })
      .select('totalAmount items createdAt')
      .lean();

    const productIds = [
      ...new Set(orders.flatMap((o) => (o.items || []).map((it) => it.product?.toString())).filter(Boolean)),
    ];
    const prods = await Product.find({ _id: { $in: productIds } }).select('category').lean();
    const catMap = new Map(prods.map((p) => [p._id.toString(), p.category]));

    let spentThisMonth = 0;
    const categoryTotals = new Map();

    for (const order of orders) {
      spentThisMonth += order.totalAmount || 0;
      for (const item of order.items || []) {
        const cat = catMap.get(item.product?.toString()) || 'Other';
        categoryTotals.set(cat, Number(((categoryTotals.get(cat) || 0) + (item.lineTotal || 0)).toFixed(2)));
      }
    }

    spentThisMonth = Number(spentThisMonth.toFixed(2));
    const monthlyBudget = Number(req.user.monthlyBudget || 0);
    const remainingBudget = Number(Math.max(0, monthlyBudget - spentThisMonth).toFixed(2));
    const overBudget = monthlyBudget > 0 && spentThisMonth > monthlyBudget;
    const categorySpend = [...categoryTotals.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    return res.json({
      success: true,
      summary: {
        monthlyBudget,
        spentThisMonth,
        remainingBudget,
        overBudget,
        orderCountThisMonth: orders.length,
        monthLabel: now.toLocaleString('en-IN', { month: 'long', year: 'numeric' }),
        categorySpend,
      },
    });
  } catch (err) {
    return next(err);
  }
}
