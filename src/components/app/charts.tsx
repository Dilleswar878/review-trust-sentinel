import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ModelRow } from "@/lib/queries";
import { modelShort } from "@/lib/format";
import { chartTooltipStyle } from "./ui";

const axis = { stroke: "var(--muted-foreground)", fontSize: 11, tickLine: false, axisLine: false } as const;

export function DistributionPie({ spam, genuine }: { spam: number; genuine: number }) {
  const data = [
    { name: "Spam", value: spam, color: "var(--spam)" },
    { name: "Genuine", value: genuine, color: "var(--genuine)" },
  ];
  const total = spam + genuine;
  return (
    <div className="relative h-64">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="88%" paddingAngle={3} stroke="none">
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip {...chartTooltipStyle} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-x-0 top-[38%] text-center">
        <p className="font-display text-2xl font-bold tabular-nums">{total}</p>
        <p className="text-[11px] text-muted-foreground">reviews</p>
      </div>
    </div>
  );
}

export function TrendChart({ data, stacked = false }: { data: { label: string; spam: number; genuine: number }[]; stacked?: boolean }) {
  if (stacked) {
    return (
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey="label" {...axis} />
            <YAxis allowDecimals={false} {...axis} />
            <Tooltip {...chartTooltipStyle} />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="genuine" name="Genuine" stackId="a" fill="var(--genuine)" radius={[0, 0, 0, 0]} />
            <Bar dataKey="spam" name="Spam" stackId="a" fill="var(--spam)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
          <defs>
            <linearGradient id="gSpam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--spam)" stopOpacity={0.45} />
              <stop offset="100%" stopColor="var(--spam)" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gGenuine" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--genuine)" stopOpacity={0.4} />
              <stop offset="100%" stopColor="var(--genuine)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="label" {...axis} />
          <YAxis allowDecimals={false} {...axis} />
          <Tooltip {...chartTooltipStyle} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Area type="monotone" dataKey="genuine" name="Genuine" stroke="var(--genuine)" strokeWidth={2} fill="url(#gGenuine)" />
          <Area type="monotone" dataKey="spam" name="Spam" stroke="var(--spam)" strokeWidth={2} fill="url(#gSpam)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ModelComparisonChart({ models, height = 280 }: { models: ModelRow[]; height?: number }) {
  const data = models
    .filter((m) => m.status === "trained")
    .map((m) => ({
      name: modelShort(m.model_key),
      Accuracy: +((m.accuracy ?? 0) * 100).toFixed(1),
      Precision: +((m.precision ?? 0) * 100).toFixed(1),
      Recall: +((m.recall ?? 0) * 100).toFixed(1),
      F1: +((m.f1_score ?? 0) * 100).toFixed(1),
    }));
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: -16, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="name" {...axis} />
          <YAxis domain={[0, 100]} unit="%" {...axis} />
          <Tooltip {...chartTooltipStyle} formatter={(v: number) => `${v}%`} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="Accuracy" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
          <Bar dataKey="Precision" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
          <Bar dataKey="Recall" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
          <Bar dataKey="F1" fill="var(--chart-4)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ModelUsageChart({ data }: { data: { name: string; spam: number; genuine: number }[] }) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 10, right: 12 }}>
          <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis type="number" allowDecimals={false} {...axis} />
          <YAxis type="category" dataKey="name" width={100} {...axis} />
          <Tooltip {...chartTooltipStyle} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="genuine" name="Genuine" stackId="m" fill="var(--genuine)" />
          <Bar dataKey="spam" name="Spam" stackId="m" fill="var(--spam)" radius={[0, 6, 6, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
