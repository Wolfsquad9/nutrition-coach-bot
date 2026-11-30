export interface StackedSegment {
  readonly label: string;
  readonly value: number;
  readonly color: string;
}

export function StackedBar({
  title,
  segments,
}: {
  readonly title: string;
  readonly segments: readonly StackedSegment[];
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  if (total <= 0) {
    return (
      <section aria-label={title}>
        <p className="tactical-label">{title}</p>
        <p className="mt-3 text-sm text-muted-foreground">No recorded distribution is available.</p>
      </section>
    );
  }

  return (
    <section aria-label={title}>
      <p className="tactical-label">{title}</p>
      <div className="mt-3 flex h-2 overflow-hidden bg-muted" role="img" aria-label={segments.map((segment) => `${segment.label}: ${segment.value}`).join(', ')}>
        {segments.map((segment) => (
          <div
            key={segment.label}
            style={{ width: `${(segment.value / total) * 100}%`, backgroundColor: segment.color }}
            title={`${segment.label}: ${segment.value}`}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {segments.map((segment) => (
          <span key={segment.label} className="text-xs text-muted-foreground">
            {segment.label}: {segment.value}
          </span>
        ))}
      </div>
    </section>
  );
}
