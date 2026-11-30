import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export interface ActivityBarPoint {
  readonly label: string;
  readonly value: number;
  readonly unit: string;
}

export function ActivityBarChart({
  title,
  description,
  points,
}: {
  readonly title: string;
  readonly description: string;
  readonly points: readonly ActivityBarPoint[];
}) {
  if (points.length === 0) {
    return (
      <section aria-label={title}>
        <h3 className="font-display text-lg font-semibold">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        <p className="mt-4 border-y border-border py-8 text-center text-sm text-muted-foreground">No recorded activity in this range.</p>
      </section>
    );
  }

  return (
    <section aria-label={title}>
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      <div className="mt-4 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={[...points]} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="2 4" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} tickLine={false} axisLine={{ stroke: 'hsl(var(--border))' }} />
            <YAxis tick={{ fontSize: 12 }} tickLine={false} axisLine={false} width={36} />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.[0]) return null;
                const point = payload[0].payload as ActivityBarPoint;
                return (
                  <div className="border border-border bg-card px-3 py-2 text-xs">
                    <p className="text-foreground">{point.label}</p>
                    <p className="mt-1 text-muted-foreground">{point.value} {point.unit}</p>
                  </div>
                );
              }}
            />
            <Bar dataKey="value" fill="hsl(var(--primary))" radius={[2, 2, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
