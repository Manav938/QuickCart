import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { signToken } from '../middleware/auth.js';

export function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    username: user.username,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive !== false,
    isAvailable: user.isAvailable !== false,
    monthlyBudget: user.monthlyBudget,
    addresses: user.addresses || [],
    cartCount: Array.isArray(user.cart)
      ? user.cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
      : 0,
    wishlistCount: Array.isArray(user.wishlist) ? user.wishlist.length : 0,
    listsCount: Array.isArray(user.shoppingLists) ? user.shoppingLists.length : 0,
    createdAt: user.createdAt,
  };
}

export async function register(req, res, next) {
  try {
    const { name, email, phone, password, role } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Full name is required.' });
    }
    if (!email || !/^\S+@\S+\.\S+$/.test(String(email).trim())) {
      return res.status(400).json({ success: false, message: 'A valid email address is required.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const safeRole = role === 'delivery' ? 'delivery' : 'customer';
    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      phone: phone ? String(phone).trim() : '',
      passwordHash,
      role: safeRole,
      isAvailable: safeRole === 'delivery',
    });

    const token = signToken(user);
    return res.status(201).json({
      success: true,
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { identifier, email, username, password } = req.body;
    const rawId = (identifier || email || username || '').trim().toLowerCase();

    if (!rawId || !password) {
      return res.status(400).json({ success: false, message: 'Email/username and password are required.' });
    }

    const user = await User.findOne({
      $or: [{ email: rawId }, { username: rawId }],
    });

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    if (user.isActive === false) {
      return res.status(403).json({ success: false, message: 'This account has been deactivated. Contact store support.' });
    }

    const isValid = await bcrypt.compare(String(password), user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    const token = signToken(user);
    return res.json({
      success: true,
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    if (!email || !/^\S+@\S+\.\S+$/.test(String(email).trim())) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    return res.status(501).json({
      success: false,
      message:
        'Automated password reset emails are not configured in this local environment. If you are signed in, you can change your password from Account > Profile.',
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res) {
  return res.json({
    success: true,
    user: sanitizeUser(req.user),
  });
}
