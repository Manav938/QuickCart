export function ErrorState({ message = 'Something went wrong.', onRetry }) {
  return (
    <div className="panel px-6 py-10 text-center" role="alert">
      <p className="font-serif text-2xl">We could not load this.</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{message}</p>
      {onRetry && (
        <button type="button" className="btn-primary mt-5" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
