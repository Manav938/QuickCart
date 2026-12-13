export function LoadingState({ label = 'Loading…', cards = 0 }) {
  if (cards > 0) {
    return (
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label={label}>
        {Array.from({ length: cards }).map((_, index) => (
          <div key={index} className="panel animate-pulse">
            <div className="aspect-[4/5] bg-paper" />
            <div className="space-y-2 p-3">
              <div className="h-3 w-1/3 bg-paper" />
              <div className="h-4 w-4/5 bg-paper" />
              <div className="h-3 w-1/2 bg-paper" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  return <p className="py-10 text-sm text-muted">{label}</p>;
}
