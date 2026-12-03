"use client";

import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { TARGET_MONTH, monthName, pct, rupees, shortDay } from "@/lib/format";

const AXIS = { fontSize: 12, fill: "var(--ink-2)" };

export function YearlyChart({ yearly, bench, benchName = "NIFTY 50" }: {
  yearly: Record<string, number>; bench: Record<string, number>; benchName?: string;
}) {
  const data = Object.keys(yearly).sort().map((y) => ({ year: y, mine: yearly[y], bench: bench[y] ?? null }));
  if (!data.length) return null;
  return (
    <figure className="chart">
      <figcaption>Each year&apos;s return, this strategy against {benchName}</figcaption>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="year" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--line)" }} interval="preserveStartEnd" />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} width={48} />
          <Tooltip formatter={(v: number) => pct(v, 1)} contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 8 }} />
          <Legend wrapperStyle={{ fontSize: 13 }} />
          <ReferenceLine y={0} stroke="var(--ink-2)" />
          <Bar dataKey="mine" name="This strategy" fill="var(--accent)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="bench" name={benchName} fill="var(--ink-3)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

export function EquityChart({ equity, capital, benchName }: {
  equity: { day: string; value: number; bench: number | null }[]; capital: number; benchName: string;
}) {
  if (equity.length < 2) return <p className="muted">The chart appears after the first two trading days.</p>;
  const data = equity.map((e) => ({ day: e.day, mine: e.value, bench: e.bench }));
  return (
    <figure className="chart">
      <figcaption>Paper account value, against simply holding {benchName} with the same money</figcaption>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="day" tick={AXIS} tickFormatter={shortDay} tickLine={false} axisLine={{ stroke: "var(--line)" }} minTickGap={40} />
          <YAxis tick={AXIS} tickFormatter={(v) => rupees(v)} tickLine={false} axisLine={false} width={84} domain={["auto", "auto"]} />
          <Tooltip labelFormatter={(l) => shortDay(String(l))} formatter={(v: number) => rupees(v)}
                   contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 8 }} />
          <Legend wrapperStyle={{ fontSize: 13 }} />
          <ReferenceLine y={capital} stroke="var(--ink-3)" strokeDasharray="4 4" />
          <Line dataKey="mine" name="Paper account" stroke="var(--accent)" strokeWidth={2.2} dot={false} isAnimationActive={false} />
          <Line dataKey="bench" name={benchName} stroke="var(--ink-3)" strokeWidth={1.5} dot={false} connectNulls isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}

export function MonthsChart({ months }: { months: { month: string; pct: number }[] }) {
  if (!months.length) return null;
  const data = months.map((m) => ({ month: monthName(m.month), pct: Number(m.pct.toFixed(2)) }));
  return (
    <figure className="chart">
      <figcaption>Return in each calendar month since it was added (orange line: the {TARGET_MONTH}% goal)</figcaption>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="month" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--line)" }} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} width={44} />
          <Tooltip formatter={(v: number) => pct(v)} contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 8 }} />
          <ReferenceLine y={0} stroke="var(--ink-2)" />
          <ReferenceLine y={TARGET_MONTH} stroke="var(--target)" strokeDasharray="5 4" />
          <Bar dataKey="pct" name="Month" fill="var(--accent)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}
