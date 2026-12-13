import { formatINR } from '../utils/currency.js';

export function PriceSummary({
  subtotal = 0,
  productDiscount = 0,
  couponDiscount = 0,
  deliveryFee,
  budget,
}) {
  const afterCoupon = Math.max(0, Number(subtotal) - Number(couponDiscount || 0));
  const fee = deliveryFee !== undefined
    ? Number(deliveryFee)
    : afterCoupon === 0 || afterCoupon >= 500
      ? 0
      : 15;
  const total = Number((afterCoupon + fee).toFixed(2));
  const overBudget = budget > 0 && afterCoupon > budget;

  return (
    <aside className="panel h-fit p-5">
      <h2 className="font-serif text-2xl">Summary</h2>
      <dl className="mt-4 space-y-2 text-sm">
        <Row label="Subtotal" value={formatINR(subtotal)} />
        {productDiscount > 0 && <Row label="Shelf savings" value={`−${formatINR(productDiscount)}`} />}
        {couponDiscount > 0 && <Row label="Coupon" value={`−${formatINR(couponDiscount)}`} />}
        <Row label="Delivery" value={fee === 0 ? 'Included' : formatINR(fee)} />
        <div className="flex justify-between border-t border-line pt-3 text-base">
          <dt>Estimated total</dt>
          <dd className="font-medium">{formatINR(total)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-xs leading-5 text-muted">
        The server confirms prices, stock, coupons, and delivery when the order is placed. Delivery is ₹15 under ₹500 after discounts.
      </p>
      {budget > 0 && (
        <p className={`mt-3 text-sm ${overBudget ? 'text-terracotta' : 'text-sage'}`}>
          {overBudget
            ? `${formatINR(afterCoupon - budget)} above your ${formatINR(budget)} monthly budget.`
            : `${formatINR(budget - afterCoupon)} left in your ${formatINR(budget)} monthly budget.`}
        </p>
      )}
    </aside>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
