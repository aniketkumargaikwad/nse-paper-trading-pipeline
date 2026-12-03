"use client";

import Link from "next/link";
import type { ResearchRow, Track } from "@/lib/types";
import { TARGET_MONTH, TRACK_PATHS, num, pct, shortDay } from "@/lib/format";
import DataTable, { type Col, type Filter } from "./DataTable";
import { Signed, TargetBar, Verdict } from "./bits";

const right = { align: "right" as const };

function paperCell(r: ResearchRow) {
  if (!r.paper) return <span className="muted">{r.passed ? "—" : "Not eligible"}</span>;
  const p = r.paper;
  if (p.pending) return <span className="badge badge-link">Starts tonight</span>;
  return (
    <Link className="paper-link" href={`/paper-trading/${p.key}/`}>
      {p.sincePct == null ? <span className="muted">Starts soon</span> : (
        <>
          <Signed v={p.sincePct} />
          <span className="muted small"> vs NIFTY {pct(p.benchPct, 1)}</span>
        </>
      )}
    </Link>
  );
}

function resultCell(r: ResearchRow) {
  if (!r.valid) return <Verdict ok={false} label="Rejected" />;
  return <Verdict ok={r.passed} label={r.passed ? "Passed" : "Failed"} />;
}

function examCell(r: ResearchRow) {
  if (!r.exam) return <span className="muted">{r.passed ? "Not opened" : "—"}</span>;
  return <Verdict ok={r.exam.ok} label={`${r.exam.ok ? "Passed" : "Failed"} ${pct(r.exam.returnPct, 1)}`} />;
}

function columns(track: Track): Col<ResearchRow>[] {
  const head: Col<ResearchRow>[] = [
    { id: "day", header: "Tested", accessorFn: (r) => r.day, cell: (c) => shortDay(c.getValue() as string),
      meta: { tip: "tested", csv: (r) => r.day } },
    { id: "version", header: "Version", accessorFn: (r) => r.version, meta: { tip: "version", hidden: true } },
    { id: "title", header: "Strategy", accessorFn: (r) => r.title,
      cell: ({ row }) => <span className="title-cell">{row.original.title}</span> },
    { id: "result", header: "History test", accessorFn: (r) => (r.valid ? (r.passed ? 2 : 1) : 0),
      cell: ({ row }) => resultCell(row.original), meta: { tip: "result", csv: (r) => (r.valid ? (r.passed ? "passed" : "failed") : "rejected") } },
    { id: "avgMonth", header: "Avg a month", accessorFn: (r) => r.avgMonth ?? -999,
      cell: ({ row }) => <TargetBar v={row.original.avgMonth} />, meta: { tip: "avgMonth", csv: (r) => r.avgMonth } },
  ];
  const tail: Col<ResearchRow>[] = [
    { id: "exam", header: "Final year", accessorFn: (r) => (r.exam ? (r.exam.ok ? 2 : 1) : 0),
      cell: ({ row }) => examCell(row.original), meta: { tip: "exam", csv: (r) => r.exam?.returnPct ?? null } },
    { id: "paper", header: "Paper trading", accessorFn: (r) => r.paper?.sincePct ?? (r.paper ? -998 : -999),
      cell: ({ row }) => paperCell(row.original), meta: { tip: "paper", csv: (r) => r.paper?.sincePct ?? null } },
  ];
  if (track === "options") {
    const idx = (u: string, f: (i: ResearchRow["options"][number]) => number | null) => (r: ResearchRow) => {
      const i = r.options.find((o) => o.underlying === u);
      return i ? f(i) : null;
    };
    return [...head,
      { id: "nifty", header: "NIFTY a month", accessorFn: (r) => idx("NIFTY", (i) => i.avgMonth)(r) ?? -999,
        cell: ({ row }) => <Signed v={idx("NIFTY", (i) => i.avgMonth)(row.original)} />, meta: { ...right, csv: idx("NIFTY", (i) => i.avgMonth) } },
      { id: "banknifty", header: "BANKNIFTY a month", accessorFn: (r) => idx("BANKNIFTY", (i) => i.avgMonth)(r) ?? -999,
        cell: ({ row }) => <Signed v={idx("BANKNIFTY", (i) => i.avgMonth)(row.original)} />, meta: { ...right, csv: idx("BANKNIFTY", (i) => i.avgMonth) } },
      { id: "tradesPerMonth", header: "Trades a month", accessorFn: (r) => r.tradesPerMonth ?? -1,
        cell: ({ row }) => num(row.original.tradesPerMonth, 1), meta: { ...right, tip: "tradesPerMonth", csv: (r) => r.tradesPerMonth } },
      { id: "worstDay", header: "Worst day", accessorFn: (r) => Math.min(...r.options.map((o) => o.worstDay ?? 0)),
        cell: ({ row }) => <Signed v={Math.min(...row.original.options.map((o) => o.worstDay ?? 0))} digits={1} />,
        meta: { ...right, tip: "worstDay" } },
      { id: "luckT", header: "Luck score", accessorFn: (r) => r.luckT ?? -99,
        cell: ({ row }) => num(row.original.luckT), meta: { ...right, tip: "luckT", csv: (r) => r.luckT } },
      ...tail];
  }
  return [...head,
    { id: "cagr", header: "A year", accessorFn: (r) => r.cagr ?? -999,
      cell: ({ row }) => <Signed v={row.original.cagr} digits={1} />, meta: { ...right, tip: "cagr", csv: (r) => r.cagr } },
    { id: "benchCagr", header: "NIFTY a year", accessorFn: (r) => r.benchCagr ?? -999,
      cell: ({ row }) => <Signed v={row.original.benchCagr} digits={1} />, meta: { ...right, tip: "benchCagr", hidden: true, csv: (r) => r.benchCagr } },
    { id: "worstFall", header: "Worst fall", accessorFn: (r) => r.worstFall ?? 999,
      cell: ({ row }) => <span className={`num ${(row.original.worstFall ?? 0) > 35 ? "down" : ""}`}>{pct(row.original.worstFall, 1, false)}</span>,
      meta: { ...right, tip: "worstFall", csv: (r) => r.worstFall } },
    { id: "luckT", header: "Luck score", accessorFn: (r) => r.luckT ?? -99,
      cell: ({ row }) => num(row.original.luckT), meta: { ...right, tip: "luckT", csv: (r) => r.luckT } },
    ...(track === "stocks" ? [{
      id: "lead", header: "vs paper rule", accessorFn: (r: ResearchRow) => r.leadOverRule ?? -99,
      cell: ({ row }: { row: { original: ResearchRow } }) => <Signed v={row.original.leadOverRule} digits={1} />,
      meta: { ...right, tip: "leadOverRule", csv: (r: ResearchRow) => r.leadOverRule },
    } as Col<ResearchRow>] : [{
      id: "invested", header: "Invested", accessorFn: (r: ResearchRow) => r.invested ?? -1,
      cell: ({ row }: { row: { original: ResearchRow } }) => pct(row.original.invested, 0, false),
      meta: { ...right, tip: "invested", hidden: true, csv: (r: ResearchRow) => r.invested },
    } as Col<ResearchRow>]),
    ...tail];
}

const FILTERS: Filter<ResearchRow>[] = [
  { id: "passed", label: "Passed", test: (r) => r.passed },
  { id: "target", label: `${TARGET_MONTH}%+ a month`, test: (r) => (r.avgMonth ?? -99) >= TARGET_MONTH },
  { id: "paper", label: "In paper trading", test: (r) => !!r.paper },
  { id: "failed", label: "Failed", test: (r) => r.valid && !r.passed },
];

export default function ResearchTable({ rows, track }: { rows: ResearchRow[]; track: Track }) {
  return (
    <DataTable
      rows={rows}
      columns={columns(track)}
      filters={FILTERS}
      searchText={(r) => [r.title, r.description, r.lessons, r.whyNot, r.day, r.version].join(" ")}
      href={(r) => `${TRACK_PATHS[track]}/${r.id}/`}
      csvName={`${track}-research`}
      defaultSort={[{ id: "day", desc: true }]}
      empty="No version matches. Clear the search or pick another filter."
    />
  );
}
