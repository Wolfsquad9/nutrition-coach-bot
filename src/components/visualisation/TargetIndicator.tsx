interface TargetIndicatorProps {
  readonly label: string;
  readonly value: number | null;
  readonly target: number | null;
  readonly unit: string;
  readonly description?: string;
}

export function TargetIndicator({ label, value, target, unit, description }: TargetIndicatorProps) {
  if (value === null || target === null) {
    return (
      <section className="border-y border-border py-4" aria-label={`${label} unavailable`}>
        <p className="tactical-label">{label}</p>
        <p className="mt-2 text-sm text-muted-foreground">{description ?? 'Insufficient recorded data.'}</p>
      </section>
    );
  }

  const max = Math.max(value, target) * 1.12;
  const valuePercent = Math.max(0, Math.min(100, (value / max) * 100));
  const targetPercent = Math.max(0, Math.min(100, (target / max) * 100));

  return (
    <section className="border-y border-border py-4" aria-label={`${label}: recorded ${value} ${unit}, target ${target} ${unit}`}>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="tactical-label">{label}</p>
          {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
        </div>
        <p className="font-display text-xl font-semibold text-foreground">
          {value.toFixed(1)} <span className="text-xs text-muted-foreground">{unit}</span>
        </p>
      </div>
      <div className="relative mt-4 h-2 bg-muted">
        <div className="h-full bg-primary" style={{ width: `${valuePercent}%` }} />
        <div
          className="absolute top-[-4px] h-4 w-px bg-info"
          style={{ left: `${targetPercent}%` }}
          aria-hidden="true"
        />
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>Recorded</span>
        <span>Target {target.toFixed(1)} {unit}</span>
      </div>
    </section>
  );
}
