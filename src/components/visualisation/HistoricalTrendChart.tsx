import { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';

export interface TrendPoint {
  date: string;
  value: number | null;
}

interface HistoricalTrendChartProps {
  readonly title: string;
  readonly description: string;
  readonly points: readonly TrendPoint[];
  readonly unit: string;
  readonly targetValue?: number;
  readonly targetLabel?: string;
  readonly height?: number;
  readonly color?: string;
}

function formatDate(date: string) {
  const value = new Date(`${date}T12:00:00`);
  if (Number.isNaN(value.getTime())) return date;
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(value);
}

export function HistoricalTrendChart({
  title,
  description,
  points,
  unit,
  targetValue,
  targetLabel = 'Target',
  height = 280,
  color = 'hsl(var(--primary))',
}: HistoricalTrendChartProps) {
  const chartData = useMemo(
    () => [...points]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((point) => ({ ...point, dateLabel: formatDate(point.date) })),
    [points],
  );
  const validPoints = chartData
    .filter((point) => typeof point.value === 'number')
    .map((point) => ({ ...point, value: point.value as number }));

  if (validPoints.length === 0) {
    return (
      <section aria-label={title}>
        <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        <div className="mt-4 border-y border-border py-10 text-center text-sm text-muted-foreground">
          No recorded {unit} measurements in this range.
        </div>
      </section>
    );
  }

  if (validPoints.length === 1) {
    return (
      <section aria-label={title}>
        <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        <div className="mt-4 border-y border-border py-8">
          <p className="tactical-label">Latest recorded value</p>
          <p className="mt-2 font-display text-3xl font-semibold text-foreground">
            {validPoints[0].value.toFixed(unit === 'kg' ? 1 : 1)} <span className="text-base text-muted-foreground">{unit}</span>
          </p>
          <p className="mt-2 text-sm text-muted-foreground">{formatDate(validPoints[0].date)} · {validPoints[0].date}</p>
          <p className="mt-3 text-xs text-muted-foreground">A trend needs at least two valid measurements.</p>
        </div>
      </section>
    );
  }

  return (
    <section aria-label={title}>
      <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      <div className="mt-4" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 12, right: 8, bottom: 4, left: 0 }}
          >
            <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="dateLabel"
              stroke="hsl(var(--muted-foreground))"
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: 'hsl(var(--border))' }}
            />
            <YAxis
              stroke="hsl(var(--muted-foreground))"
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              width={44}
              unit={` ${unit}`}
            />
            {typeof targetValue === 'number' && (
              <ReferenceLine
                y={targetValue}
                stroke="hsl(var(--info))"
                strokeDasharray="5 5"
                label={{ value: targetLabel, position: 'insideTopRight', fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              />
            )}
            <Tooltip
              cursor={{ stroke: 'hsl(var(--primary))', strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                if (!active || !payload?.[0]) return null;
                const point = payload[0].payload as TrendPoint & { dateLabel: string };
                if (typeof point.value !== 'number') return null;
                return (
                  <div className="border border-border bg-card px-3 py-2 text-xs shadow-lg">
                    <p className="font-medium text-foreground">{point.date}</p>
                    <p className="mt-1 text-muted-foreground">
                      {point.value.toFixed(unit === 'kg' ? 1 : 1)} {unit}
                    </p>
                  </div>
                );
              }}
            />
            <Line
              type="linear"
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              dot={{ r: 3, fill: color, strokeWidth: 0 }}
              connectNulls={false}
              activeDot={{ r: 5, fill: color, stroke: 'hsl(var(--background))', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only" aria-label={`${title} recorded values`}>
        <thead><tr><th>Date</th><th>Value</th></tr></thead>
        <tbody>
          {validPoints.map((point) => (
            <tr key={point.date}><td>{point.date}</td><td>{point.value} {unit}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
