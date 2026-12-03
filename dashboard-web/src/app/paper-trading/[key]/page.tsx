import Link from "next/link";
import { notFound } from "next/navigation";
import { Back, ReviewBadge, Signed, Stat, TargetBar } from "@/components/bits";
import { EquityChart, MonthsChart } from "@/components/Charts";
import { load } from "@/lib/data";
import { TRACK_NAMES, TRACK_PATHS, day, num, pct, price, rupees, shortDay } from "@/lib/format";
import type { PaperBook } from "@/lib/types";

export const dynamicParams = false;

export function generateStaticParams() {
  return load().paper.map((b) => ({ key: b.key }));
}

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return { title: load().paper.find((b) => b.key === key)?.title ?? "Paper account" };
}

function Steps({ b }: { b: PaperBook }) {
  const through = b.completeThrough ?? "";
  const steps = [
    { label: "Added to paper trading", when: day(b.start), done: true },
    { label: "First trade", when: b.running ? "done" : "waiting", done: b.running },
    { label: "6-month review", when: day(b.review6m), done: through >= b.review6m },
    { label: "12-month review", when: day(b.review12m), done: through >= b.review12m },
    { label: "Real money can be discussed", when: b.verdict === "PASSED" ? "now" : "only after passing both", done: b.verdict === "PASSED" },
  ];
  return (
    <ol className="steps">
      {steps.map((s) => (
        <li key={s.label} className={s.done ? "done" : ""}>
          <span className="step-label">{s.label}</span>
          <span className="step-when">{s.when}</span>
        </li>
      ))}
    </ol>
  );
}

export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const b = load().paper.find((x) => x.key === key);
  if (!b) notFound();
  const closed = b.trips.filter((t) => t.closed).reverse();
  return (
    <article className="detail">
      <Back href="/paper-trading/" label="Paper trading" />
      <header className="detail-head">
        <div className="detail-tags"><ReviewBadge verdict={b.verdict} lead={b.leadPts} /></div>
        <h1>{b.title}</h1>
        <p className="lead">
          {b.source}, paper-traded since {day(b.start)}
          {b.completeThrough ? `, figures up to ${day(b.completeThrough)}` : ""}.
        </p>
        {b.research ? (
          <p className="next-step">From the research: <Link href={`${TRACK_PATHS[b.research.track]}/${b.research.id}/`}>
            {b.research.title}</Link> ({TRACK_NAMES[b.research.track]})</p>
        ) : null}
      </header>

      {!b.running ? (
        <p className="why-not"><strong>Not trading yet:</strong> {b.state}. Monthly strategies make their first move at the next month-end.</p>
      ) : (
        <>
          <dl className="stats">
            <Stat label="Started with" value={rupees(b.capital)} />
            <Stat label="Worth now" value={rupees(b.value)} />
            <Stat label="Since added" k="sincePct" value={<Signed v={b.sincePct} />} />
            <Stat label={`${b.benchName}, same days`} k="benchPct" value={<Signed v={b.benchPct} />} />
            <Stat label="Ahead of the index by" k="leadPts" value={<span className={`num ${(b.leadPts ?? 0) >= 0 ? "up" : "down"}`}>{num(b.leadPts, 2)} pts</span>} />
            <Stat label="Avg a month" k="paperAvgMonth" value={<TargetBar v={b.avgMonth} />} sub={`${b.months.length} month(s)`} />
            <Stat label="Worst fall" k="worstFall" value={pct(b.worstFall, 1, false)} sub="stops at 30%" />
            <Stat label="Win rate" k="winRate" value={b.closedTrades ? `${num(b.winRate, 0)}%` : "—"} sub={`${b.wins} of ${b.closedTrades} closed trades`} />
            <Stat label="Profit factor" k="profitFactor" value={num(b.profitFactor)} />
            <Stat label="Reward : risk" k="rewardRisk" value={num(b.rewardRisk)} />
            <Stat label="Trades a month" k="tradesPerMonth" value={num(b.tradesPerMonth, 1)} />
          </dl>
          {b.closedTrades > 0 && b.closedTrades < 5 ? (
            <p className="muted small">Only {b.closedTrades} closed trade(s): win rate and profit factor mean little yet.</p>
          ) : null}
          <EquityChart equity={b.equity} capital={b.capital} benchName={b.benchName} />
          <MonthsChart months={b.months} />
        </>
      )}

      <section className="panel">
        <h2>The road to real money</h2>
        <p className="muted">{b.verdictDetail}</p>
        <Steps b={b} />
      </section>

      {b.holdings.length ? (
        <section>
          <h2>Holding now</h2>
          <div className="scroller">
            <table className="tbl compact">
              <thead><tr><th>What</th><th>Bought on</th><th className="right">Bought at</th><th className="right">Price now</th><th className="right">Gain</th><th className="right">₹ gain</th></tr></thead>
              <tbody>
                {b.holdings.map((h) => (
                  <tr key={`${h.what}-${h.opened}`}>
                    <td>{h.what}</td><td>{shortDay(h.opened)}</td>
                    <td className="right num">{price(h.boughtAt)}</td><td className="right num">{price(h.last)}</td>
                    <td className="right"><Signed v={h.returnPct} /></td>
                    <td className="right num">{rupees(h.pnl)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : b.running ? <p className="muted">Holding cash right now.</p> : null}

      {closed.length ? (
        <section>
          <h2>Closed trades</h2>
          <div className="scroller">
            <table className="tbl compact">
              <thead><tr><th>What</th><th>Bought</th><th>Sold</th><th className="right">Bought at</th><th className="right">Sold at</th><th className="right">Return</th><th className="right">₹ result</th></tr></thead>
              <tbody>
                {closed.map((t, i) => (
                  <tr key={`${t.what}-${t.opened}-${i}`}>
                    <td>{t.what}</td><td>{shortDay(t.opened)}</td><td>{shortDay(t.closed)}</td>
                    <td className="right num">{price(t.boughtAt)}</td><td className="right num">{price(t.last)}</td>
                    <td className="right"><Signed v={t.returnPct} /></td><td className="right num">{rupees(t.pnl)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="prose-block">
        <h3>What it showed in testing</h3>
        <p>{b.training}</p>
      </section>
    </article>
  );
}
