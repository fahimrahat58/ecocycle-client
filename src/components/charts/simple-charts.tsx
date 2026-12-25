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

const COLORS = ["#3B82F6", "#0D9488", "#C9740A", "#9061F9", "#E84393", "#0891B2"];
const GRID_STROKE = "var(--chart-grid, #c3d6cb)";
const AXIS_TICK = { fontSize: 12, fontWeight: 500, fill: "var(--chart-tick, #4a5f55)" };
const AXIS_LINE = { stroke: "var(--chart-axis, #a9c4b6)" };
const TOOLTIP_CONTENT_STYLE = {
  borderRadius: 12,
  border: "1px solid var(--chart-tooltip-border, #b9d2c5)",
  backgroundColor: "var(--chart-tooltip-bg, #ffffff)",
  boxShadow: "var(--chart-tooltip-shadow, 0 10px 30px rgba(17, 38, 29, 0.14))",
  color: "var(--chart-tooltip-text, #183126)",
  fontSize: 12,
  padding: "10px 12px",
};
const TOOLTIP_LABEL_STYLE = { color: "var(--chart-tooltip-text, #183126)", fontWeight: 600, marginBottom: 4 };
const TOOLTIP_ITEM_STYLE = { color: "var(--chart-tooltip-text, #183126)", padding: "2px 0" };
const TOOLTIP_WRAPPER_STYLE = { outline: "none", zIndex: 20 };
const BAR_TOOLTIP_CURSOR = { fill: "var(--chart-cursor, rgba(100, 116, 139, 0.08))", stroke: "none" };
const AREA_TOOLTIP_CURSOR = {
  stroke: "var(--chart-cursor-line, rgba(100, 116, 139, 0.45))",
  strokeWidth: 1,
  strokeDasharray: "4 4",
};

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
  color = COLORS[0],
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
              <stop offset="5%" stopColor={color} stopOpacity={0.3} />
              <stop offset="95%" stopColor={color} stopOpacity={0.06} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={AXIS_LINE}
          />
          <YAxis
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            tickFormatter={defaultTickFormatter}
          />
          <Tooltip
            contentStyle={TOOLTIP_CONTENT_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            itemStyle={TOOLTIP_ITEM_STYLE}
            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
            cursor={AREA_TOOLTIP_CURSOR}
            formatter={(value) => [defaultTickFormatter(value), ""]}
          />
          <Area
            type="monotone"
            dataKey={yKey}
            stroke={color}
            strokeWidth={2.5}
            fill={`url(#${gradientId})`}
            dot={{ r: 3, fill: color, stroke: "var(--surface, #ffffff)", strokeWidth: 1.5 }}
            activeDot={{ r: 5, fill: color, stroke: "var(--surface, #ffffff)", strokeWidth: 2 }}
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
  color = COLORS[0],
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
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={AXIS_LINE}
            interval={0}
            angle={longLabels ? -30 : 0}
            textAnchor={longLabels ? "end" : "middle"}
            height={longLabels ? 50 : 30}
          />
          <YAxis
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            tickFormatter={defaultTickFormatter}
            allowDecimals={!integerDomain}
          />
          <Tooltip
            contentStyle={TOOLTIP_CONTENT_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            itemStyle={TOOLTIP_ITEM_STYLE}
            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
            cursor={BAR_TOOLTIP_CURSOR}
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
            stroke="var(--surface, #ffffff)"
            strokeWidth={2}
          >
            {data.map((_, i) => (
              <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={TOOLTIP_CONTENT_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            itemStyle={TOOLTIP_ITEM_STYLE}
            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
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
        <div key={item.label} className="flex items-center gap-2 text-xs font-medium text-[var(--foreground)]">
          <span
            className="h-3 w-3 shrink-0 rounded-full border"
            style={{ backgroundColor: item.color, borderColor: "var(--border-strong)" }}
          />
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

export const CHART_COLORS = COLORS;
