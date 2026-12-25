"use client";

import { useId } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const COLORS = ["#1f7a55", "#5aa98a", "#a7d7c3", "#d7a84a", "#6aa6d8", "#8b8fc9"];

function defaultTickFormatter(value: unknown): string {
  if (typeof value === "number") {
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
  }
  return String(value ?? "");
}

export function SimpleAreaChart({
  data,
  xKey,
  yKey,
  color = "#1f7a55",
}: {
  data: Record<string, unknown>[];
  xKey: string;
  yKey: string;
  color?: string;
}) {
  const gradientId = `${useId()}-fill-${yKey}`;
  return (
    <div className="h-72 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.25} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid, #e6efe9)" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={{ fontSize: 12, fill: "var(--chart-tick, #6b7f75)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--chart-grid, #e6efe9)" }}
          />
          <YAxis
            tick={{ fontSize: 12, fill: "var(--chart-tick, #6b7f75)" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={defaultTickFormatter}
          />
          <Tooltip
            contentStyle={{ borderRadius: 12, border: "1px solid var(--border, #d9e7df)", backgroundColor: "var(--surface, #ffffff)", color: "var(--foreground, #183126)", fontSize: 12 }}
            labelStyle={{ color: "var(--foreground, #183126)" }}
            formatter={(value) => [defaultTickFormatter(value), ""]}
          />
          <Area
            type="monotone"
            dataKey={yKey}
            stroke={color}
            strokeWidth={2.2}
            fill={`url(#${gradientId})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimpleBarChart({
  data,
  xKey,
  yKey,
  color = "#1f7a55",
  longLabels = false,
}: {
  data: Record<string, unknown>[];
  xKey: string;
  yKey: string;
  color?: string;
  longLabels?: boolean;
}) {
  const maxValue = data.reduce((max, d) => {
    const v = Number(d[yKey]);
    return Number.isFinite(v) ? Math.max(max, v) : max;
  }, 0);
  const integerDomain = maxValue > 0 && Number.isInteger(maxValue);
  return (
    <div className="h-72 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: longLabels ? 40 : 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid, #e6efe9)" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={{ fontSize: 12, fill: "var(--chart-tick, #6b7f75)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--chart-grid, #e6efe9)" }}
            interval={0}
            angle={longLabels ? -30 : 0}
            textAnchor={longLabels ? "end" : "middle"}
            height={longLabels ? 50 : 30}
          />
          <YAxis
            tick={{ fontSize: 12, fill: "var(--chart-tick, #6b7f75)" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={defaultTickFormatter}
            allowDecimals={!integerDomain}
          />
          <Tooltip
            contentStyle={{ borderRadius: 12, border: "1px solid var(--border, #d9e7df)", backgroundColor: "var(--surface, #ffffff)", color: "var(--foreground, #183126)", fontSize: 12 }}
            labelStyle={{ color: "var(--foreground, #183126)" }}
            formatter={(value) => [defaultTickFormatter(value), ""]}
          />
          <Bar dataKey={yKey} fill={color} radius={[6, 6, 0, 0]} maxBarSize={48} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimpleDonutChart({
  data,
  nameKey,
  valueKey,
}: {
  data: Record<string, unknown>[];
  nameKey: string;
  valueKey: string;
}) {
  return (
    <div className="h-72 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey={valueKey}
            nameKey={nameKey}
            cx="50%"
            cy="50%"
            innerRadius="40%"
            outerRadius="70%"
            paddingAngle={3}
            stroke="none"
          >
            {data.map((_, i) => (
              <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ borderRadius: 12, border: "1px solid var(--border, #d9e7df)", backgroundColor: "var(--surface, #ffffff)", color: "var(--foreground, #183126)", fontSize: 12 }}
            labelStyle={{ color: "var(--foreground, #183126)" }}
            formatter={(value, name) => [defaultTickFormatter(value), name]}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChartLegend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 md:mt-0 md:flex-col md:items-start">
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-2 text-xs text-[var(--muted)]">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

export const CHART_COLORS = COLORS;
