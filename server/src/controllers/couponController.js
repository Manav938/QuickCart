import { Coupon } from '../models/Coupon.js';

export function computeCouponDiscount(coupon, subtotal) {
  if (!coupon || !coupon.isActive) {
    return { valid: false, message: 'Coupon code is inactive or invalid.' };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
    return { valid: false, message: 'This coupon has expired.' };
  }
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, message: 'This coupon has reached its usage limit.' };
  }
  if (subtotal < (coupon.minPurchase || 0)) {
    return {
      valid: false,
      message: `Minimum order of ₹${coupon.minPurchase} required for ${coupon.code}.`,
    };
  }

  let discount = 0;
  if (coupon.discountType === 'percentage') {
    discount = (subtotal * coupon.discountValue) / 100;
    if (coupon.maxDiscount && discount > coupon.maxDiscount) {
      discount = coupon.maxDiscount;
    }
  } else {
    discount = coupon.discountValue;
  }

  discount = Number(Math.min(subtotal, Math.max(0, discount)).toFixed(2));
  return { valid: true, discount };
}

export async function listActiveCoupons(_req, res, next) {
  try {
    const now = new Date();
    const coupons = await Coupon.find({
      isActive: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    })
      .sort({ minPurchase: 1 })
      .lean();

    const available = coupons.filter(
      (c) => !c.usageLimit || c.usedCount < c.usageLimit
    );

    return res.json({ success: true, coupons: available });
  } catch (err) {
    return next(err);
  }
}

export async function validateCoupon(req, res, next) {
  try {
    const { code, subtotal = 0 } = req.body;
    if (!code || !String(code).trim()) {
      return res.status(400).json({ success: false, message: 'Please enter a coupon code.' });
    }

    const coupon = await Coupon.findOne({ code: String(code).trim().toUpperCase() });
    const result = computeCouponDiscount(coupon, Number(subtotal) || 0);
    if (!result.valid) {
      return res.status(400).json({ success: false, message: result.message });
    }

    return res.json({
      success: true,
      coupon: {
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        minPurchase: coupon.minPurchase,
        maxDiscount: coupon.maxDiscount,
      },
      discountAmount: result.discount,
    });
  } catch (err) {
    return next(err);
  }
}

// Admin coupon CRUD
export async function listAllCoupons(_req, res, next) {
  try {
    const coupons = await Coupon.find({}).sort({ createdAt: -1 }).lean();
    return res.json({ success: true, coupons });
  } catch (err) {
    return next(err);
  }
}

export async function createCoupon(req, res, next) {
  try {
    const { code, description, discountType, discountValue, minPurchase, maxDiscount, expiresAt, usageLimit, isActive = true } = req.body;
    if (!code || !discountType || !discountValue) {
      return res.status(400).json({
        success: false,
        message: 'Code, discount type, and discount value are required.',
      });
    }

    const normalizedCode = String(code).trim().toUpperCase();
    const exists = await Coupon.findOne({ code: normalizedCode });
    if (exists) {
      return res.status(409).json({ success: false, message: 'A coupon with this code already exists.' });
    }

    const coupon = await Coupon.create({
      code: normalizedCode,
      description: description ? String(description).trim() : '',
      discountType,
      discountValue: Number(discountValue),
      minPurchase: Number(minPurchase) || 0,
      maxDiscount: maxDiscount ? Number(maxDiscount) : null,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      usageLimit: usageLimit ? Number(usageLimit) : null,
      isActive: Boolean(isActive),
    });

    return res.status(201).json({ success: true, coupon });
  } catch (err) {
    return next(err);
  }
}

export async function updateCoupon(req, res, next) {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) return res.status(404).json({ success: false, message: 'Coupon not found.' });

    const fields = ['code', 'description', 'discountType', 'discountValue', 'minPurchase', 'maxDiscount', 'expiresAt', 'usageLimit', 'isActive'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) {
        if (f === 'code') coupon.code = String(req.body.code).trim().toUpperCase();
        else if (f === 'expiresAt') coupon.expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : null;
        else if (f === 'maxDiscount' || f === 'usageLimit') coupon[f] = req.body[f] ? Number(req.body[f]) : null;
        else coupon[f] = req.body[f];
      }
    });

    await coupon.save();
    return res.json({ success: true, coupon });
  } catch (err) {
    return next(err);
  }
}

export async function deleteCoupon(req, res, next) {
  try {
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (!coupon) return res.status(404).json({ success: false, message: 'Coupon not found.' });
    return res.json({ success: true, message: 'Coupon deleted.' });
  } catch (err) {
    return next(err);
  }
}
