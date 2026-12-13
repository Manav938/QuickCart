import { formatINR } from '../../utils/currency.js';

export function RevenueBarChart({ data = [], labelKey = 'date', emptyLabel = 'No sales data yet.' }) {
  if (!data.length) {
    return <p className="py-8 text-center text-sm text-muted">{emptyLabel}</p>;
  }

  const slice = data.slice(-12);
  const maxRevenue = Math.max(1, ...slice.map((d) => d.revenue || 0));

  return (
    <div className="space-y-3">
      <div className="flex h-44 items-end gap-2 border-b border-line pb-2 pt-4">
        {slice.map((item) => {
          const pct = Math.max(4, Math.round(((item.revenue || 0) / maxRevenue) * 100));
          return (
            <div key={item[labelKey]} className="group flex flex-1 flex-col items-center gap-1.5">
              <div className="relative flex h-36 w-full items-end justify-center">
                <div
                  className="w-full max-w-[32px] bg-forest transition-all group-hover:bg-terracotta"
                  style={{ height: `${pct}%` }}
                  title={`${item[labelKey]}: ${formatINR(item.revenue)} (${item.orders} orders)`}
                />
              </div>
              <span className="max-w-full truncate text-[10px] text-muted">
                {String(item[labelKey]).slice(-5)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-xs text-muted">
        <span>Showing {slice.length} periods</span>
        <span>Peak: {formatINR(maxRevenue)}</span>
      </div>
    </div>
  );
}

export function HorizontalBarList({ items = [], labelKey, valueKey, formatValue = (v) => v }) {
  if (!items.length) {
    return <p className="py-6 text-sm text-muted">No records available yet.</p>;
  }
  const maxVal = Math.max(1, ...items.map((i) => Number(i[valueKey]) || 0));

  return (
    <ul className="space-y-3 text-sm">
      {items.map((item) => {
        const val = Number(item[valueKey]) || 0;
        const pct = Math.round((val / maxVal) * 100);
        return (
          <li key={item[labelKey]}>
            <div className="flex items-center justify-between gap-3">
              <span className="truncate">{item[labelKey]}</span>
              <span className="shrink-0 font-medium">{formatValue(val, item)}</span>
            </div>
            <div className="mt-1 h-2 bg-paper">
              <div className="h-2 bg-sage transition-all" style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
