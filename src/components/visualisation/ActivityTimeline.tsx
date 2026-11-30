export interface TimelineItem {
  readonly id: string;
  readonly date: string;
  readonly title: string;
  readonly detail: string;
  readonly status?: 'recorded' | 'pending';
}

export function ActivityTimeline({
  title,
  items,
}: {
  readonly title: string;
  readonly items: readonly TimelineItem[];
}) {
  return (
    <section aria-label={title}>
      <p className="tactical-label">{title}</p>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No recorded activity in this view.</p>
      ) : (
        <ol className="mt-3 border-l border-border">
          {items.map((item) => (
            <li key={item.id} className="relative pl-5 pb-4">
              <span
                className={`absolute -left-1 top-1 h-2 w-2 rounded-full ${
                  item.status === 'pending' ? 'bg-warning' : 'bg-primary'
                }`}
                aria-hidden="true"
              />
              <time className="text-xs text-muted-foreground">{item.date}</time>
              <p className="mt-1 text-sm font-medium text-foreground">{item.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
