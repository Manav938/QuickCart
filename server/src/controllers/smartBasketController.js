import { Product } from '../models/Product.js';
import { attachProductComputedFields } from '../utils/unitPrice.js';

/**
 * Generates a budget-constrained Smart Basket from live inventory.
 * Uses a transparent multi-pass bounded greedy heuristic:
 *   Pass 1: Allocate requested products (if in stock and within budget), tracking misses + alternatives.
 *   Pass 2: Ensure category coverage across selected categories using preference-ranked candidates.
 *   Pass 3: Fill remaining budget with highest-scoring candidates (optional multi-unit scaling if prioritizeQuantities).
 */
export async function generateSmartBasket(req, res, next) {
  try {
    const {
      budget,
      categories = [],
      requiredProducts = [],
      preferences = {},
    } = req.body;

    const numericBudget = Number(budget);
    if (!Number.isFinite(numericBudget) || numericBudget <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid budget greater than ₹0.',
      });
    }

    const {
      prioritizeLowerCost = false,
      preferredBrands = [],
      prioritizeQuantities = false,
      preferEssentials = true,
      excludeProductIds = [],
    } = preferences || {};

    const excludedSet = new Set((excludeProductIds || []).map(String));
    const preferredBrandSet = new Set((preferredBrands || []).map((b) => String(b).toLowerCase()));
    const selectedCategorySet = new Set((categories || []).map((c) => String(c).toLowerCase()));

    const rawCatalog = await Product.find({ isActive: true }).lean();
    if (rawCatalog.length === 0) {
      return res.json({
        success: true,
        basket: {
          items: [],
          basketTotal: 0,
          budget: numericBudget,
          remainingBudget: numericBudget,
          budgetUsagePercent: 0,
          missingRequestedItems: [],
          alternatives: [],
          statusMessage: 'The catalog currently has no active products.',
          algorithmNote: 'Bounded greedy allocation across active inventory.',
        },
      });
    }

    const catalog = rawCatalog.map(attachProductComputedFields);
    const catalogMap = new Map(catalog.map((p) => [p._id.toString(), p]));

    const inStockPool = catalog.filter(
      (p) => p.stock > 0 && !excludedSet.has(p._id.toString())
    );

    const selectedMap = new Map(); // productId -> { product, quantity, reason }
    let spent = 0;
    const missingRequestedItems = [];

    const findAlternatives = (product, maxAffordable) => {
      return inStockPool
        .filter(
          (cand) =>
            cand._id.toString() !== product._id.toString() &&
            cand.category.toLowerCase() === product.category.toLowerCase() &&
            cand.price <= maxAffordable
        )
        .sort((a, b) => {
          if (a.unitPriceValue !== null && b.unitPriceValue !== null) {
            return a.unitPriceValue - b.unitPriceValue;
          }
          return a.price - b.price;
        })
        .slice(0, 3);
    };

    // Pass 1: Required products
    for (const reqItem of requiredProducts) {
      const pid = String(reqItem.productId || reqItem._id || '');
      const desiredQty = Math.max(1, Math.floor(Number(reqItem.quantity) || 1));
      const prod = catalogMap.get(pid);

      if (!prod || !prod.isActive || excludedSet.has(pid)) {
        missingRequestedItems.push({
          productId: pid,
          name: prod?.name || 'Unavailable item',
          reason: 'Product unavailable or excluded.',
          alternatives: prod ? findAlternatives(prod, numericBudget - spent) : [],
        });
        continue;
      }

      if (prod.stock <= 0) {
        missingRequestedItems.push({
          productId: pid,
          name: prod.name,
          price: prod.price,
          reason: 'Currently out of stock.',
          alternatives: findAlternatives(prod, numericBudget - spent),
        });
        continue;
      }

      const remaining = numericBudget - spent;
      const affordableQty = Math.min(desiredQty, prod.stock, Math.floor(remaining / prod.price));

      if (affordableQty <= 0) {
        missingRequestedItems.push({
          productId: pid,
          name: prod.name,
          price: prod.price,
          reason: `Exceeds remaining budget (₹${remaining.toFixed(0)} left).`,
          alternatives: findAlternatives(prod, remaining),
        });
        continue;
      }

      selectedMap.set(pid, {
        product: prod,
        quantity: affordableQty,
        reason: 'Requested item',
      });
      spent += prod.price * affordableQty;

      if (affordableQty < desiredQty) {
        missingRequestedItems.push({
          productId: pid,
          name: prod.name,
          price: prod.price,
          reason: `Included ${affordableQty} of ${desiredQty} requested due to stock or budget limit.`,
          alternatives: [],
        });
      }
    }

    // Score candidate products transparently based on user preferences
    const scoreCandidate = (p) => {
      let score = 0;
      const catMatches = selectedCategorySet.size === 0 || selectedCategorySet.has(p.category.toLowerCase());
      if (catMatches) score += 35;
      if (preferEssentials && p.isEssential) score += 20;
      if (preferredBrandSet.has(p.brand.toLowerCase())) score += 25;
      if (p.discountPercent > 0) score += Math.min(15, p.discountPercent * 0.6);
      score += (p.rating || 4) * 3;

      if (prioritizeLowerCost) {
        // Favor lower absolute sticker price so more distinct essentials fit small budgets
        score += Math.max(0, 30 - p.price * 0.12);
      } else if (p.unitPriceValue !== null && p.unitPriceValue > 0) {
        // Favor stronger value per 100g / 100ml / unit
        score += Math.min(25, 200 / p.unitPriceValue);
      }
      return score;
    };

    const candidatePool = inStockPool
      .filter((p) =>
        selectedCategorySet.size > 0 ? selectedCategorySet.has(p.category.toLowerCase()) : true
      )
      .sort((a, b) => scoreCandidate(b) - scoreCandidate(a));

    // Pass 2: One best-scoring affordable pick per chosen category (category coverage)
    const coveredCategories = new Set(
      [...selectedMap.values()].map((entry) => entry.product.category.toLowerCase())
    );

    const targetCategories =
      selectedCategorySet.size > 0
        ? [...selectedCategorySet]
        : ['vegetables', 'fruits', 'dairy', 'grains', 'bakery', 'beverages'];

    for (const cat of targetCategories) {
      if (coveredCategories.has(cat)) continue;
      const remaining = numericBudget - spent;
      const pick = candidatePool.find(
        (p) =>
          p.category.toLowerCase() === cat &&
          !selectedMap.has(p._id.toString()) &&
          p.price <= remaining
      );
      if (pick) {
        selectedMap.set(pick._id.toString(), {
          product: pick,
          quantity: 1,
          reason: `Covers ${pick.category}`,
        });
        spent += pick.price;
        coveredCategories.add(cat);
      }
    }

    // Pass 3: Fill remaining budget across ranked candidates
    for (const cand of candidatePool) {
      const remaining = numericBudget - spent;
      if (remaining < 10) break;
      const pid = cand._id.toString();
      if (selectedMap.has(pid)) continue;
      if (cand.price <= remaining) {
        selectedMap.set(pid, {
          product: cand,
          quantity: 1,
          reason:
            preferEssentials && cand.isEssential
              ? 'Everyday essential'
              : prioritizeLowerCost
              ? 'Budget-friendly pick'
              : 'Strong unit value',
        });
        spent += cand.price;
      }
    }

    // Optional Pass 4: When prioritizeQuantities is enabled, boost staple quantities (max 3 per item)
    if (prioritizeQuantities && selectedMap.size > 0) {
      let addedMore = true;
      while (addedMore) {
        addedMore = false;
        for (const entry of selectedMap.values()) {
          const remaining = numericBudget - spent;
          const cap = Math.min(3, entry.product.stock);
          if (entry.quantity < cap && entry.product.price <= remaining) {
            entry.quantity += 1;
            spent += entry.product.price;
            addedMore = true;
          }
        }
      }
    }

    const items = [...selectedMap.values()].map((entry) => ({
      product: entry.product,
      quantity: entry.quantity,
      lineTotal: Number((entry.product.price * entry.quantity).toFixed(2)),
      reason: entry.reason,
    }));

    const basketTotal = Number(spent.toFixed(2));
    const remainingBudget = Number(Math.max(0, numericBudget - basketTotal).toFixed(2));
    const budgetUsagePercent = Number(Math.min(100, (basketTotal / numericBudget) * 100).toFixed(1));

    // Suggest swaps or add-ons for remaining budget
    const usedIds = new Set(items.map((i) => i.product._id.toString()));
    const alternatives = inStockPool
      .filter((p) => !usedIds.has(p._id.toString()) && p.price <= remainingBudget)
      .sort((a, b) => scoreCandidate(b) - scoreCandidate(a))
      .slice(0, 6);

    const lowestAvailablePrice = inStockPool.length ? Math.min(...inStockPool.map((p) => p.price)) : 0;
    let statusMessage = null;
    if (items.length === 0 && numericBudget < lowestAvailablePrice) {
      statusMessage = `Your ₹${numericBudget} budget is below the lowest in-stock item price (₹${lowestAvailablePrice}). Increase your budget slightly to build a basket.`;
    } else if (items.length === 0) {
      statusMessage = 'No matching in-stock products fit the selected filters and budget.';
    }

    return res.json({
      success: true,
      basket: {
        items,
        basketTotal,
        budget: numericBudget,
        remainingBudget,
        budgetUsagePercent,
        missingRequestedItems,
        alternatives,
        statusMessage,
        algorithmNote:
          'Built using a multi-pass bounded greedy selection scored by your category, essential, brand, and cost/unit-value preferences. It prioritizes practical coverage within budget rather than claiming mathematical global optimality across every subset.',
      },
    });
  } catch (err) {
    return next(err);
  }
}
