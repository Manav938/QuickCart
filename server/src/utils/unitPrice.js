/**
 * Normalizes product package weights/volumes/counts into comparable base units
 * so unit prices (₹ per 100g, ₹ per 100ml, or ₹ per pc) are mathematically accurate.
 */
export function computeUnitPriceInfo(price, unitAmount, unitMeasure) {
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(unitAmount) || unitAmount <= 0 || !unitMeasure) {
    return {
      unitPriceValue: null,
      unitPriceLabel: null,
      normalizedBase: null,
    };
  }

  const measure = String(unitMeasure).trim().toLowerCase();

  if (measure === 'g' || measure === 'gm' || measure === 'gms') {
    const per100g = (price / unitAmount) * 100;
    return {
      unitPriceValue: Number(per100g.toFixed(2)),
      unitPriceLabel: `₹${per100g.toFixed(2)} / 100g`,
      normalizedBase: '100g',
    };
  }

  if (measure === 'kg') {
    const grams = unitAmount * 1000;
    const per100g = (price / grams) * 100;
    return {
      unitPriceValue: Number(per100g.toFixed(2)),
      unitPriceLabel: `₹${per100g.toFixed(2)} / 100g`,
      normalizedBase: '100g',
    };
  }

  if (measure === 'ml') {
    const per100ml = (price / unitAmount) * 100;
    return {
      unitPriceValue: Number(per100ml.toFixed(2)),
      unitPriceLabel: `₹${per100ml.toFixed(2)} / 100ml`,
      normalizedBase: '100ml',
    };
  }

  if (measure === 'l' || measure === 'ltr' || measure === 'litre' || measure === 'liter') {
    const ml = unitAmount * 1000;
    const per100ml = (price / ml) * 100;
    return {
      unitPriceValue: Number(per100ml.toFixed(2)),
      unitPriceLabel: `₹${per100ml.toFixed(2)} / 100ml`,
      normalizedBase: '100ml',
    };
  }

  const perPiece = price / unitAmount;
  const labelUnit = measure === 'pc' || measure === 'pcs' || measure === 'piece' ? 'pc' : measure;
  return {
    unitPriceValue: Number(perPiece.toFixed(2)),
    unitPriceLabel: `₹${perPiece.toFixed(2)} / ${labelUnit}`,
    normalizedBase: labelUnit,
  };
}

export function attachProductComputedFields(doc) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const unitInfo = computeUnitPriceInfo(obj.price, obj.unitAmount, obj.unitMeasure);
  const discountPercent =
    obj.mrp && obj.mrp > obj.price ? Math.round(((obj.mrp - obj.price) / obj.mrp) * 100) : 0;

  return {
    ...obj,
    unitPriceValue: unitInfo.unitPriceValue,
    unitPriceLabel: unitInfo.unitPriceLabel,
    normalizedBase: unitInfo.normalizedBase,
    discountPercent,
  };
}
