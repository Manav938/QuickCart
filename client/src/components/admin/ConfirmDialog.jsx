export function ConfirmDialog({
  open,
  title = 'Confirm action',
  message = 'Are you sure you want to continue?',
  confirmLabel = 'Confirm',
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true">
      <div className="panel w-full max-w-md bg-card p-6 shadow-soft">
        <p className="kicker">Confirmation</p>
        <h2 className="mt-1 font-serif text-2xl">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-muted">{message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn-line text-xs" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={`${danger ? 'btn-terracotta' : 'btn-primary'} text-xs`}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
