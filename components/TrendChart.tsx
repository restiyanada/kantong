"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { displayIDR, formatShortDate } from "@/lib/format";
import { useBalanceVisibility } from "@/lib/balanceVisibility";

export interface TrendSeries {
  key: string;
  label?: string;
  color: string;
}

export function TrendChart<T extends { date: string }>({
  points,
  series,
  stacked = false,
}: {
  points: T[];
  series: TrendSeries[];
  stacked?: boolean;
}) {
  const { hidden } = useBalanceVisibility();

  if (points.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-1 text-center">
        <p className="text-sm font-medium text-[#6B6D70]">Nothing logged in this range</p>
        <p className="text-xs text-[#ADAFAF]">Log a transaction on Telegram to see it here.</p>
      </div>
    );
  }

  const labelFor = (key: unknown) =>
    series.find((s) => s.key === key)?.label ?? String(key);

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={stacked ? 0.5 : 0.18} />
                <stop offset="100%" stopColor={s.color} stopOpacity={stacked ? 0.15 : 0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid stroke="#EFEFEC" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatShortDate}
            tick={{ fontSize: 11, fill: "#8A8C8E" }}
            tickLine={false}
            axisLine={{ stroke: "#EAEAE6" }}
            minTickGap={24}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#8A8C8E" }}
            tickLine={false}
            axisLine={false}
            width={0}
          />
          <Tooltip
            formatter={(value, name) =>
              series.length > 1
                ? [displayIDR(Number(value), hidden), labelFor(name)]
                : displayIDR(Number(value), hidden)
            }
            labelFormatter={(label) => formatShortDate(String(label))}
            contentStyle={{
              borderRadius: 10,
              border: "1px solid #EAEAE6",
              boxShadow: "0 4px 12px rgba(26,27,30,0.08)",
              fontSize: 12,
            }}
          />
          {series.length > 1 && (
            <Legend formatter={labelFor} wrapperStyle={{ fontSize: 12 }} />
          )}
          {series.map((s) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              stackId={stacked ? "stack" : undefined}
              stroke={s.color}
              strokeWidth={stacked ? 1.5 : 2.25}
              fill={`url(#fill-${s.key})`}
              animationDuration={400}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
