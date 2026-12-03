"use client";

import type { PaperBook } from "@/lib/types";
import { num, pct, rupees, shortDay } from "@/lib/format";
import DataTable, { type Col, type Filter } from "./DataTable";
import { ReviewBadge, Signed, TargetBar } from "./bits";

const right = { align: "right" as const };
const has = (v: number | null) => v ?? -9999;

const COLUMNS: Col<PaperBook>[] = [
  { id: "title", header: "Strategy", accessorFn: (b) => b.title,
    cell: ({ row }) => <span className="title-cell">{row.original.title}<span className="sub">{row.original.source}</span></span> },
  { id: "start", header: "Added", accessorFn: (b) => b.start, cell: (c) => shortDay(c.getValue() as string) },
  { id: "value", header: "Worth now", accessorFn: (b) => b.value,
    cell: ({ row }) => <span className="num">{rupees(row.original.value)}</span>,
    meta: { ...right, csv: (b) => Math.round(b.value) } },
  { id: "sincePct", header: "Since added", accessorFn: (b) => has(b.sincePct),
    cell: ({ row }) => <Signed v={row.original.sincePct} />, meta: { ...right, tip: "sincePct", csv: (b) => b.sincePct } },
  { id: "benchPct", header: "Index, same days", accessorFn: (b) => has(b.benchPct),
    cell: ({ row }) => <span className="muted"><Signed v={row.original.benchPct} /></span>,
    meta: { ...right, tip: "benchPct", csv: (b) => b.benchPct } },
  { id: "avgMonth", header: "Avg a month", accessorFn: (b) => has(b.avgMonth),
    cell: ({ row }) => <TargetBar v={row.original.avgMonth} />, meta: { tip: "paperAvgMonth", csv: (b) => b.avgMonth } },
  { id: "worstFall", header: "Worst fall", accessorFn: (b) => has(b.worstFall),
    cell: ({ row }) => pct(row.original.worstFall, 1, false), meta: { ...right, tip: "worstFall", csv: (b) => b.worstFall } },
  { id: "winRate", header: "Win rate", accessorFn: (b) => has(b.winRate),
    cell: ({ row }) => row.original.closedTrades ? `${num(row.original.winRate, 0)}% (${row.original.wins}/${row.original.closedTrades})` : <span className="muted">No closed trade</span>,
    meta: { ...right, tip: "winRate", csv: (b) => b.winRate } },
  { id: "profitFactor", header: "Profit factor", accessorFn: (b) => has(b.profitFactor),
    cell: ({ row }) => row.original.profitFactor == null ? <span className="muted">—</span> : num(row.original.profitFactor),
    meta: { ...right, tip: "profitFactor", hidden: true, csv: (b) => b.profitFactor } },
  { id: "rewardRisk", header: "Reward : risk", accessorFn: (b) => has(b.rewardRisk),
    cell: ({ row }) => row.original.rewardRisk == null ? <span className="muted">—</span> : num(row.original.rewardRisk),
    meta: { ...right, tip: "rewardRisk", hidden: true, csv: (b) => b.rewardRisk } },
  { id: "tradesPerMonth", header: "Trades a month", accessorFn: (b) => has(b.tradesPerMonth),
    cell: ({ row }) => num(row.original.tradesPerMonth, 1), meta: { ...right, tip: "tradesPerMonth", hidden: true, csv: (b) => b.tradesPerMonth } },
  { id: "review", header: "Verdict", accessorFn: (b) => b.verdict,
    cell: ({ row }) => <ReviewBadge verdict={row.original.verdict} lead={row.original.leadPts} />, meta: { tip: "review" } },
];

const FILTERS: Filter<PaperBook>[] = [
  { id: "running", label: "Trading now", test: (b) => b.running },
  { id: "ahead", label: "Beating the index", test: (b) => (b.leadPts ?? -1) >= 0 },
  { id: "behind", label: "Behind the index", test: (b) => b.running && (b.leadPts ?? 0) < 0 },
  { id: "waiting", label: "Not started", test: (b) => !b.running },
];

export default function PaperTable({ books }: { books: PaperBook[] }) {
  return (
    <DataTable
      rows={books}
      columns={COLUMNS}
      filters={FILTERS}
      searchText={(b) => [b.title, b.training, b.source, ...b.holdings.map((h) => h.what)].join(" ")}
      href={(b) => `/paper-trading/${b.key}/`}
      csvName="paper-trading"
      defaultSort={[{ id: "sincePct", desc: true }]}
      empty="No paper book matches."
    />
  );
}
