"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { compactNumber, fullNumber, type ChartData, type ValueFormat } from "./logic";

export const PALETTE = ["#2563eb", "#38bdf8", "#6366f1", "#14b8a6", "#f59e0b", "#ec4899", "#94a3b8", "#22c55e"];
const AXIS = { fontSize: 11, fill: "#64748b" };
const GRID = "#eef2f7";

function TooltipBox({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
      <p className="font-semibold text-slate-900">{title}</p>
      {lines.map((line) => <p className="mt-0.5 tabular-nums text-slate-600" key={line}>{line}</p>)}
    </div>
  );
}

type TooltipDatum = { name: string; value: number; x?: number; y?: number };
type TooltipProps = { active?: boolean; payload?: ReadonlyArray<{ payload?: unknown }> };

function datum(props: TooltipProps): TooltipDatum | null {
  return props.active && props.payload?.length ? (props.payload[0].payload as TooltipDatum) : null;
}

function shorten(text: string, length = 18): string {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

export function ChartView({ data, format, valueLabel, xLabel, yLabel, xFormat, yFormat }: {
  data: ChartData;
  format?: ValueFormat;
  valueLabel: string;
  xLabel?: string;
  yLabel?: string;
  xFormat?: ValueFormat;
  yFormat?: ValueFormat;
}) {
  const valueTooltip = (props: TooltipProps) => {
    const point = datum(props);
    return point ? <TooltipBox lines={[`${valueLabel}: ${fullNumber(point.value, format)}`]} title={point.name} /> : null;
  };

  if (data.kind === "pivot") {
    const max = Math.max(1, ...data.pivot.cells.flat());
    return (
      <div className="max-h-72 overflow-auto rounded-lg border border-slate-100">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 bg-white">
            <tr>
              <th className="px-2 py-2" />
              {data.pivot.columns.map((column) => <th className="whitespace-nowrap px-2 py-2 font-semibold text-slate-600" key={column} title={column}>{shorten(column, 14)}</th>)}
            </tr>
          </thead>
          <tbody>
            {data.pivot.rows.map((row, rowIndex) => (
              <tr key={row}>
                <th className="whitespace-nowrap px-2 py-1.5 font-medium text-slate-700" title={row}>{shorten(row, 20)}</th>
                {data.pivot.cells[rowIndex].map((value, columnIndex) => (
                  <td className="px-1 py-1" key={columnIndex}>
                    <span
                      className="block rounded-md px-2 py-1 text-right tabular-nums transition-colors"
                      style={{ background: `rgba(37, 99, 235, ${0.06 + (value / max) * 0.6})`, color: value / max > 0.55 ? "#fff" : "#0f172a" }}
                      title={fullNumber(value, format)}
                    >
                      {compactNumber(value, format)}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (data.kind === "scatter") {
    return (
      <ResponsiveContainer height={260} width="100%">
        <ScatterChart margin={{ top: 8, right: 12, bottom: 18, left: 4 }}>
          <CartesianGrid stroke={GRID} />
          <XAxis dataKey="x" name={xLabel} tick={AXIS} tickFormatter={(value: number) => compactNumber(value, xFormat)} type="number" label={{ value: xLabel, position: "insideBottom", offset: -10, style: AXIS }} />
          <YAxis dataKey="y" name={yLabel} tick={AXIS} tickFormatter={(value: number) => compactNumber(value, yFormat)} type="number" width={56} />
          <Tooltip
            content={(props: TooltipProps) => {
              const point = datum(props);
              return point ? <TooltipBox lines={[`${xLabel}: ${fullNumber(point.x ?? 0, xFormat)}`, `${yLabel}: ${fullNumber(point.y ?? 0, yFormat)}`]} title={point.name} /> : null;
            }}
            cursor={{ strokeDasharray: "3 3" }}
          />
          <Scatter animationDuration={700} data={data.points} fill="#2563eb" fillOpacity={0.55} />
        </ScatterChart>
      </ResponsiveContainer>
    );
  }

  if (data.points.length === 0) {
    return <p className="flex h-40 items-center justify-center text-xs text-slate-500">No values to show with the current filters.</p>;
  }

  if (data.kind === "trend") {
    return (
      <ResponsiveContainer height={240} width="100%">
        <AreaChart data={data.points} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
          <defs>
            <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#2563eb" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="name" minTickGap={24} tick={AXIS} tickLine={false} />
          <YAxis tick={AXIS} tickFormatter={(value: number) => compactNumber(value, format)} tickLine={false} width={56} />
          <Tooltip content={valueTooltip} cursor={{ stroke: "#93c5fd" }} />
          <Area animationDuration={800} dataKey="value" fill="url(#trendFill)" stroke="#2563eb" strokeWidth={2} type="monotone" />
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  if (data.kind === "donut") {
    const total = data.points.reduce((sum, point) => sum + point.value, 0) || 1;
    return (
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="h-48 w-48 shrink-0">
          <ResponsiveContainer height="100%" width="100%">
            <PieChart>
              <Pie animationDuration={800} data={data.points} dataKey="value" innerRadius={52} nameKey="name" outerRadius={84} paddingAngle={2} stroke="none">
                {data.points.map((point, index) => <Cell fill={PALETTE[index % PALETTE.length]} key={point.name} />)}
              </Pie>
              <Tooltip content={valueTooltip} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="w-full space-y-1.5 text-xs">
          {data.points.map((point, index) => (
            <li className="flex items-center gap-2" key={point.name}>
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: PALETTE[index % PALETTE.length] }} />
              <span className="min-w-0 flex-1 truncate text-slate-700" title={point.name}>{point.name}</span>
              <span className="tabular-nums text-slate-500">{Math.round((point.value / total) * 100)}%</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const horizontal = data.kind !== "histogram";
  if (horizontal) {
    const height = Math.max(160, data.points.length * 30 + 24);
    const longest = Math.min(22, Math.max(...data.points.map((point) => point.name.length)));
    return (
      <ResponsiveContainer height={height} width="100%">
        <BarChart data={data.points} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 4 }}>
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis tick={AXIS} tickFormatter={(value: number) => compactNumber(value, format)} tickLine={false} type="number" />
          <YAxis dataKey="name" interval={0} tick={AXIS} tickFormatter={(value: string) => shorten(value, 22)} tickLine={false} type="category" width={Math.max(60, longest * 6.6)} />
          <Tooltip content={valueTooltip} cursor={{ fill: "#eff6ff" }} />
          <Bar animationDuration={700} dataKey="value" fill="#2563eb" radius={[0, 6, 6, 0]} />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer height={240} width="100%">
      <BarChart data={data.points} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="name" interval="preserveStartEnd" tick={AXIS} tickLine={false} />
        <YAxis allowDecimals={false} tick={AXIS} tickLine={false} width={44} />
        <Tooltip content={valueTooltip} cursor={{ fill: "#eff6ff" }} />
        <Bar animationDuration={700} dataKey="value" fill="#38bdf8" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
