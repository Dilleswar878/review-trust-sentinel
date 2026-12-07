import { at } from "./ml/array-access";
import { addDays, addMonths, addWeeks, format, startOfDay, startOfMonth, startOfWeek } from "date-fns";

export type Period = "daily" | "weekly" | "monthly";
type Row = { predicted_label: string; created_at: string; model_name: string };

export function summarize(rows: Row[]) {
  const spam = rows.filter((r) => r.predicted_label === "spam").length;
  const genuine = rows.length - spam;
  return { total: rows.length, spam, genuine, rate: rows.length ? spam / rows.length : 0 };
}

const PERIODS: Record<Period, { count: number; start: (d: Date) => Date; add: (d: Date, n: number) => Date; fmt: string }> = {
  daily: { count: 14, start: startOfDay, add: addDays, fmt: "dd MMM" },
  weekly: { count: 12, start: (d) => startOfWeek(d, { weekStartsOn: 1 }), add: addWeeks, fmt: "'Wk' dd MMM" },
  monthly: { count: 12, start: startOfMonth, add: addMonths, fmt: "MMM yy" },
};

/** Buckets the last N days / weeks / months (ending now) with spam/genuine counts. */
export function buildTrend(rows: Row[], period: Period, now = new Date()) {
  const cfg = PERIODS[period];
  const end = cfg.start(now);
  const buckets = Array.from({ length: cfg.count }, (_, i) => {
    const start = cfg.add(end, i - (cfg.count - 1));
    return { start, label: format(start, cfg.fmt), spam: 0, genuine: 0, total: 0 };
  });
  const first = at(buckets, 0).start.getTime();
  for (const r of rows) {
    const t = new Date(r.created_at);
    if (t.getTime() < first) continue;
    const key = cfg.start(t).getTime();
    const b = buckets.find((x) => x.start.getTime() === key);
    if (!b) continue;
    if (r.predicted_label === "spam") b.spam++;
    else b.genuine++;
    b.total++;
  }
  return { buckets: buckets.map(({ start: _s, ...rest }) => rest), since: at(buckets, 0).start };
}

export function byModel(rows: Row[]) {
  const map = new Map<string, { spam: number; genuine: number }>();
  for (const r of rows) {
    const m = map.get(r.model_name) ?? { spam: 0, genuine: 0 };
    if (r.predicted_label === "spam") m.spam++;
    else m.genuine++;
    map.set(r.model_name, m);
  }
  return map;
}
