import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { Order } from '../models/Order.js';
import { attachProductComputedFields } from '../utils/unitPrice.js';

export async function listProducts(req, res, next) {
  try {
    const {
      search = '',
      category = '',
      brand = '',
      minPrice,
      maxPrice,
      minRating,
      inStock,
      hasDiscount,
      featured,
      bestSellers,
      essentials,
      bestValue,
      sort = 'popular',
      page = 1,
      limit = 24,
      includeInactive,
    } = req.query;

    const filter = {};
    if (!(includeInactive === 'true' && req.user?.role === 'admin')) {
      filter.isActive = true;
    }

    if (category && category !== 'All') {
      const cats = String(category)
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      if (cats.length === 1) {
        filter.category = new RegExp(`^${cats[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
      } else if (cats.length > 1) {
        filter.category = { $in: cats };
      }
    }

    if (brand) {
      const brands = String(brand)
        .split(',')
        .map((b) => b.trim())
        .filter(Boolean);
      if (brands.length > 0) {
        filter.brand = { $in: brands };
      }
    }

    if (search && String(search).trim()) {
      const q = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const rx = new RegExp(q, 'i');
      filter.$or = [{ name: rx }, { brand: rx }, { category: rx }, { description: rx }, { tags: rx }];
    }

    if (minPrice !== undefined && minPrice !== '') {
      filter.price = { ...(filter.price || {}), $gte: Number(minPrice) };
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      filter.price = { ...(filter.price || {}), $lte: Number(maxPrice) };
    }
    if (minRating !== undefined && minRating !== '') {
      filter.rating = { $gte: Number(minRating) };
    }
    if (inStock === 'true') {
      filter.stock = { $gt: 0 };
    }
    if (featured === 'true') filter.isFeatured = true;
    if (bestSellers === 'true') filter.isBestSeller = true;
    if (essentials === 'true') filter.isEssential = true;

    const allActive = await Product.find(filter).lean();
    let enriched = allActive.map(attachProductComputedFields);

    if (hasDiscount === 'true') {
      enriched = enriched.filter((p) => p.discountPercent > 0);
    }

    if (bestValue === 'true') {
      enriched = enriched
        .filter((p) => p.unitPriceValue !== null && p.stock > 0)
        .sort((a, b) => a.unitPriceValue - b.unitPriceValue);
    } else {
      switch (sort) {
        case 'price_asc':
          enriched.sort((a, b) => a.price - b.price);
          break;
        case 'price_desc':
          enriched.sort((a, b) => b.price - a.price);
          break;
        case 'rating_desc':
          enriched.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
          break;
        case 'discount_desc':
          enriched.sort((a, b) => b.discountPercent - a.discountPercent);
          break;
        case 'best_value':
          enriched.sort((a, b) => {
            if (a.unitPriceValue === null && b.unitPriceValue === null) return a.price - b.price;
            if (a.unitPriceValue === null) return 1;
            if (b.unitPriceValue === null) return -1;
            return a.unitPriceValue - b.unitPriceValue;
          });
          break;
        case 'newest':
          enriched.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
          break;
        case 'popular':
        default:
          enriched.sort((a, b) => b.salesCount - a.salesCount || b.rating - a.rating);
          break;
      }
    }

    const total = enriched.length;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 24));
    const startIdx = (pageNum - 1) * limitNum;
    const paginated = enriched.slice(startIdx, startIdx + limitNum);

    // Compute facets across all active catalog products so filter sidebars stay informative
    const catalogBase = await Product.find({ isActive: true }).select('category brand price').lean();
    const categoriesFacet = [...new Set(catalogBase.map((p) => p.category))].sort();
    const brandsFacet = [...new Set(catalogBase.map((p) => p.brand))].sort();
    const prices = catalogBase.map((p) => p.price);
    const priceRange = {
      min: prices.length ? Math.min(...prices) : 0,
      max: prices.length ? Math.max(...prices) : 500,
    };

    return res.json({
      success: true,
      products: paginated,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
      facets: {
        categories: categoriesFacet,
        brands: brandsFacet,
        priceRange,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getProductById(req, res, next) {
  try {
    const productDoc = await Product.findById(req.params.id);
    if (!productDoc || (!productDoc.isActive && req.user?.role !== 'admin')) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const product = attachProductComputedFields(productDoc);

    // Comparable alternatives in the same category with real unit price comparison
    const sameCategoryDocs = await Product.find({
      _id: { $ne: productDoc._id },
      category: productDoc.category,
      isActive: true,
      stock: { $gt: 0 },
    }).lean();

    const alternatives = sameCategoryDocs
      .map(attachProductComputedFields)
      .sort((a, b) => {
        if (a.unitPriceValue !== null && b.unitPriceValue !== null) {
          return a.unitPriceValue - b.unitPriceValue;
        }
        return a.price - b.price;
      })
      .slice(0, 4);

    // Frequently bought together derived from actual orders
    const relatedOrders = await Order.find({
      'items.product': productDoc._id,
      status: { $ne: 'Cancelled' },
    })
      .select('items.product')
      .lean();

    const coCount = new Map();
    for (const order of relatedOrders) {
      for (const item of order.items) {
        const pid = item.product?.toString();
        if (pid && pid !== productDoc._id.toString()) {
          coCount.set(pid, (coCount.get(pid) || 0) + 1);
        }
      }
    }

    let frequentlyBoughtTogether = [];
    if (coCount.size > 0) {
      const sortedIds = [...coCount.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
      const coDocs = await Product.find({
        _id: { $in: sortedIds },
        isActive: true,
        stock: { $gt: 0 },
      }).lean();
      const mapDocs = new Map(coDocs.map((d) => [d._id.toString(), attachProductComputedFields(d)]));
      frequentlyBoughtTogether = sortedIds.map((id) => mapDocs.get(id)).filter(Boolean).slice(0, 4);
    }

    if (frequentlyBoughtTogether.length < 4) {
      const existingIds = new Set([productDoc._id.toString(), ...frequentlyBoughtTogether.map((p) => p._id.toString())]);
      const fallbackDocs = await Product.find({
        _id: { $nin: [...existingIds] },
        category: { $ne: productDoc.category },
        isActive: true,
        stock: { $gt: 0 },
        isEssential: true,
      })
        .sort({ salesCount: -1 })
        .limit(4 - frequentlyBoughtTogether.length)
        .lean();
      frequentlyBoughtTogether.push(...fallbackDocs.map(attachProductComputedFields));
    }

    return res.json({
      success: true,
      product,
      alternatives,
      frequentlyBoughtTogether,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getRecommendations(req, res, next) {
  try {
    const rawIds = String(req.query.productIds || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const limit = Math.min(12, Math.max(1, Number(req.query.limit) || 6));

    const excludeSet = new Set(rawIds);
    const coScores = new Map();

    if (rawIds.length > 0) {
      const orders = await Order.find({
        'items.product': { $in: rawIds },
        status: { $ne: 'Cancelled' },
      })
        .select('items.product')
        .lean();

      for (const order of orders) {
        for (const item of order.items) {
          const pid = item.product?.toString();
          if (pid && !excludeSet.has(pid)) {
            coScores.set(pid, (coScores.get(pid) || 0) + 1);
          }
        }
      }
    }

    let recommended = [];
    if (coScores.size > 0) {
      const ids = [...coScores.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([id]) => id);
      const docs = await Product.find({ _id: { $in: ids }, isActive: true, stock: { $gt: 0 } }).lean();
      const map = new Map(docs.map((d) => [d._id.toString(), attachProductComputedFields(d)]));
      recommended = ids.map((id) => map.get(id)).filter(Boolean);
    }

    if (recommended.length < limit) {
      const excludeAll = [...excludeSet, ...recommended.map((p) => p._id.toString())];
      const topDocs = await Product.find({
        _id: { $nin: excludeAll },
        isActive: true,
        stock: { $gt: 0 },
      })
        .sort({ salesCount: -1, rating: -1 })
        .limit(limit - recommended.length)
        .lean();
      recommended.push(...topDocs.map(attachProductComputedFields));
    }

    return res.json({
      success: true,
      source: coScores.size > 0 ? 'order_cooccurrence' : 'popular_complements',
      products: recommended,
    });
  } catch (err) {
    return next(err);
  }
}

export async function addProductReview(req, res, next) {
  try {
    const { rating, comment = '' } = req.body;
    const numericRating = Number(rating);
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5.' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    product.reviews.unshift({
      user: req.user._id,
      authorName: req.user.name,
      rating: numericRating,
      comment: String(comment).trim(),
    });

    const totalReviews = product.reviews.length;
    const avg = product.reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews;
    product.reviewCount = totalReviews;
    product.rating = Number(avg.toFixed(1));

    await product.save();
    return res.status(201).json({
      success: true,
      product: attachProductComputedFields(product),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getCategories(_req, res, next) {
  try {
    const [agg, savedCategories] = await Promise.all([
      Product.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: '$category',
            count: { $sum: 1 },
            inStockCount: { $sum: { $cond: [{ $gt: ['$stock', 0] }, 1, 0] } },
            minPrice: { $min: '$price' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean(),
    ]);

    const aggMap = new Map(agg.map((c) => [c._id, c]));
    const seen = new Set();
    const categories = [];

    for (const cat of savedCategories) {
      const stats = aggMap.get(cat.name);
      if (stats) {
        seen.add(cat.name);
        categories.push({
          _id: cat._id,
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          image: cat.image,
          count: stats.count,
          inStockCount: stats.inStockCount,
          minPrice: stats.minPrice,
        });
      }
    }

    for (const c of agg) {
      if (!seen.has(c._id)) {
        categories.push({
          name: c._id,
          slug: String(c._id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
          count: c.count,
          inStockCount: c.inStockCount,
          minPrice: c.minPrice,
        });
      }
    }

    return res.json({ success: true, categories });
  } catch (err) {
    return next(err);
  }
}

export async function createProduct(req, res, next) {
  try {
    const {
      name,
      brand,
      category,
      description,
      price,
      mrp,
      unit,
      unitAmount,
      unitMeasure,
      stock,
      image,
      ingredients,
      nutritionalInfo,
      storageInstructions,
      origin,
      isEssential,
      isFeatured,
      isBestSeller,
      isActive = true,
    } = req.body;

    if (!name || !category || !description || price === undefined || !unit || !image) {
      return res.status(400).json({
        success: false,
        message: 'Name, category, description, price, unit, and image are required.',
      });
    }

    const numericStock = Math.max(0, Number(stock) || 0);
    const product = await Product.create({
      name: String(name).trim(),
      brand: brand ? String(brand).trim() : 'QuickCart Farmstead',
      category: String(category).trim(),
      description: String(description).trim(),
      price: Number(price),
      mrp: mrp ? Number(mrp) : Number(price),
      unit: String(unit).trim(),
      unitAmount: unitAmount ? Number(unitAmount) : 1,
      unitMeasure: unitMeasure || 'pc',
      stock: numericStock,
      image: String(image).trim(),
      ingredients,
      nutritionalInfo,
      storageInstructions,
      origin,
      isEssential: Boolean(isEssential),
      isFeatured: Boolean(isFeatured),
      isBestSeller: Boolean(isBestSeller),
      isActive: Boolean(isActive),
      stockHistory: [
        {
          delta: numericStock,
          previousStock: 0,
          newStock: numericStock,
          reason: 'Created by admin',
          changedBy: req.user?.email || 'admin',
        },
      ],
    });

    const io = req.app.get('io');
    if (io) io.emit('inventory:updated', { productId: product._id.toString(), stock: product.stock });

    return res.status(201).json({
      success: true,
      product: attachProductComputedFields(product),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateProduct(req, res, next) {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const previousStock = product.stock;
    const updatable = [
      'name',
      'brand',
      'category',
      'description',
      'price',
      'mrp',
      'unit',
      'unitAmount',
      'unitMeasure',
      'stock',
      'image',
      'ingredients',
      'nutritionalInfo',
      'storageInstructions',
      'origin',
      'isEssential',
      'isFeatured',
      'isBestSeller',
      'isActive',
    ];

    updatable.forEach((field) => {
      if (req.body[field] !== undefined) {
        product[field] = req.body[field];
      }
    });

    if (req.body.stock !== undefined && Number(req.body.stock) !== previousStock) {
      const nextStock = Math.max(0, Number(req.body.stock));
      product.stock = nextStock;
      product.stockHistory.unshift({
        delta: nextStock - previousStock,
        previousStock,
        newStock: nextStock,
        reason: req.body.stockReason || 'Updated in admin catalog',
        changedBy: req.user?.email || 'admin',
      });
    }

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

export async function deleteProduct(req, res, next) {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    return res.json({ success: true, message: 'Product deleted.' });
  } catch (err) {
    return next(err);
  }
}

export async function listAdminCategories(_req, res, next) {
  try {
    const [categories, counts] = await Promise.all([
      Category.find({}).sort({ sortOrder: 1, name: 1 }).lean(),
      Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
    ]);
    const countMap = new Map(counts.map((c) => [c._id, c.count]));
    return res.json({
      success: true,
      categories: categories.map((c) => ({ ...c, productCount: countMap.get(c.name) || 0 })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createCategory(req, res, next) {
  try {
    const { name, description = '', image = '', sortOrder = 0, isActive = true } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required.' });
    }
    const cleanName = String(name).trim();
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const exists = await Category.findOne({ $or: [{ name: cleanName }, { slug }] });
    if (exists) {
      return res.status(409).json({ success: false, message: 'Category already exists.' });
    }
    const category = await Category.create({
      name: cleanName,
      slug,
      description: String(description).trim(),
      image: String(image).trim(),
      sortOrder: Number(sortOrder) || 0,
      isActive: Boolean(isActive),
    });
    return res.status(201).json({ success: true, category });
  } catch (err) {
    return next(err);
  }
}

export async function updateCategory(req, res, next) {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }
    const oldName = category.name;
    if (req.body.name !== undefined && String(req.body.name).trim()) {
      category.name = String(req.body.name).trim();
      category.slug = category.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    }
    if (req.body.description !== undefined) category.description = String(req.body.description).trim();
    if (req.body.image !== undefined) category.image = String(req.body.image).trim();
    if (req.body.sortOrder !== undefined) category.sortOrder = Number(req.body.sortOrder) || 0;
    if (req.body.isActive !== undefined) category.isActive = Boolean(req.body.isActive);

    await category.save();
    if (oldName !== category.name) {
      await Product.updateMany({ category: oldName }, { $set: { category: category.name } });
    }
    return res.json({ success: true, category });
  } catch (err) {
    return next(err);
  }
}

export async function deleteCategory(req, res, next) {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }
    return res.json({ success: true, message: 'Category deleted.' });
  } catch (err) {
    return next(err);
  }
}
