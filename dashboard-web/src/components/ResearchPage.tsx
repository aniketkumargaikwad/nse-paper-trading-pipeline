import { researchFor } from "@/lib/data";
import type { Track } from "@/lib/types";
import { TARGET_MONTH, day } from "@/lib/format";
import { PageHead } from "./bits";
import ResearchTable from "./ResearchTable";

const LEADS: Record<Track, string> = {
  index: "The AI designs plans that switch between NSE's own indexes (Momentum, Quality, Midcap and others) and cash, and tests each on history from 2006, the 2008 crash included, with costs and fund fees.",
  stocks: "Momentum rotation: hold the NIFTY 200 stocks that rose most over the past year, re-chosen each month. Each version must beat the rule already being paper-traded. Note: tested on today's stock list, which flatters past results.",
  options: "The AI designs NIFTY and BANKNIFTY option strategies and tests them on real option prices: daily since 2016, minute by minute since late 2024.",
};

export default function ResearchPage({ track, title }: { track: Track; title: string }) {
  const rows = researchFor(track);
  const valid = rows.filter((r) => r.valid);
  const passed = valid.filter((r) => r.passed);
  const atTarget = valid.filter((r) => (r.avgMonth ?? -99) >= TARGET_MONTH);
  const paper = rows.filter((r) => r.paper);
  return (
    <>
      <PageHead title={title} lead={LEADS[track]}>
        <ul className="facts">
          <li><b>{valid.length}</b> versions tested</li>
          <li><b>{passed.length}</b> passed the history test</li>
          <li><b>{atTarget.length}</b> averaged {TARGET_MONTH}%+ a month</li>
          <li><b>{paper.length}</b> in paper trading</li>
          <li>Last research day: <b>{day(rows[0]?.day)}</b></li>
        </ul>
      </PageHead>
      <ResearchTable rows={rows} track={track} />
    </>
  );
}
