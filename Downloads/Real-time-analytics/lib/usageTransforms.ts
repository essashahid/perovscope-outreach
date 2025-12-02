import { UsageTimeseriesRow } from '../types/user';

export type LineSeriesPoint = {
  date: string;
  [eventName: string]: number | string;
};

export type LineSeriesResult = {
  data: LineSeriesPoint[];
  events: string[];
};

export type PieDatum = {
  name: string;
  value: number;
};

export type FunnelDatum = {
  name: string;
  value: number;
};

export type HeatmapCell = {
  date: string;
  count: number;
};

export type HeatmapRow = {
  label: string;
  cells: HeatmapCell[];
};

const DAY_IN_MS = 1000 * 60 * 60 * 24;

export function buildLineSeries(rows: UsageTimeseriesRow[] = []): LineSeriesResult {
  const events = Array.from(new Set(rows.map((row) => row.event_name))).sort();
  const byDay = new Map<string, LineSeriesPoint>();

  rows.forEach((row) => {
    const existing = byDay.get(row.day) ?? { date: row.day };
    existing[row.event_name] = row.events;
    byDay.set(row.day, existing);
  });

  const data = Array.from(byDay.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  return { data, events };
}

export function buildPieData(rows: UsageTimeseriesRow[] = []): PieDatum[] {
  const totals = new Map<string, number>();

  rows.forEach((row) => {
    totals.set(row.event_name, (totals.get(row.event_name) ?? 0) + Number(row.events));
  });

  return Array.from(totals.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

export function buildFunnelData(rows: UsageTimeseriesRow[] = []): FunnelDatum[] {
  const agg = buildPieData(rows);
  const order = ['Pricing Viewed', 'Checkout Started', 'Checkout Completed'];
  const lookup = new Map(agg.map((item) => [item.name, item.value]));

  return order
    .map((name) => ({ name, value: lookup.get(name) ?? 0 }))
    .filter((step) => step.value > 0);
}

export function buildHeatmapRows(
  rows: UsageTimeseriesRow[] = [],
  weeks = 6,
): HeatmapRow[] {
  const totalsByDay = new Map<string, number>();
  rows.forEach((row) => {
    totalsByDay.set(row.day, (totalsByDay.get(row.day) ?? 0) + Number(row.events));
  });

  const totalDays = weeks * 7;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today.getTime() - DAY_IN_MS * (totalDays - 1));

  const matrix: HeatmapCell[][] = Array.from({ length: 7 }, () => []);
  for (let day = 0; day < totalDays; day += 1) {
    const current = new Date(start.getTime() + day * DAY_IN_MS);
    const iso = current.toISOString().slice(0, 10);
    const count = totalsByDay.get(iso) ?? 0;
    const weekday = (current.getDay() + 6) % 7; // Monday = 0
    matrix[weekday].push({ date: iso, count });
  }

  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return matrix.map((cells, index) => ({
    label: labels[index],
    cells,
  }));
}


