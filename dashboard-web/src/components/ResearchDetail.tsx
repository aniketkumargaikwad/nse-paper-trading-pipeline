import Link from "next/link";
import type { ResearchRow } from "@/lib/types";
import { MAX_FALL, TARGET_MONTH, TRACK_NAMES, TRACK_PATHS, day, num, pct } from "@/lib/format";
import { Back, Prose, Signed, Stat, TargetBar, Verdict } from "./bits";
import { YearlyChart } from "./Charts";

const CHECK_NAMES: Record<string, string> = {
  return: `At least ${TARGET_MONTH}% a month on average`,
  fall: `Worst fall within ${MAX_FALL}%`,
  luck: "Unlikely to be luck (luck score high enough)",
  halves: "Worked in both halves of the history, not just one",
  nearby: "Small changes to its settings still work",
  years: "Beat NIFTY 50 in enough years",
  better: "Better than the plans already found",
};

function nextStep(r: ResearchRow): string {
  if (!r.valid) return "This version was rejected before testing: its rules could not be run. Nothing to do.";
  if (!r.passed) return "It did not pass the history test, so it is not paper-traded. Its lessons feed the next research day.";
  if (r.paper?.pending) return "It passed and has been added to paper trading. Its paper account starts with tonight's update.";
  if (r.paper && r.paper.sincePct == null) return "It passed and has been added to paper trading. It starts trading at its next decision day.";
  if (r.paper) return "It passed and is being paper-traded. It needs to pass its 6- and 12-month paper reviews before real money is worth discussing.";
  return "It passed the history test. It will be paper-traded from the next research run.";
}

export default function ResearchDetail({ r }: { r: ResearchRow }) {
  const backTo = TRACK_PATHS[r.track];
  return (
    <article className="detail">
      <Back href={`${backTo}/`} label={TRACK_NAMES[r.track]} />
      <header className="detail-head">
        <div className="detail-tags">
          {r.valid ? <Verdict ok={r.passed} label={r.passed ? "Passed the history test" : "Failed the history test"} />
                   : <Verdict ok={false} label="Rejected before testing" />}
          {r.exam ? <Verdict ok={r.exam.ok} label={r.exam.ok ? "Passed the final year" : "Failed the final year"} /> : null}
          {r.paper && !r.paper.pending ? <Link className="badge badge-link" href={`/paper-trading/${r.paper.key}/`}>In paper trading</Link> : null}
        </div>
        <h1>{r.title}</h1>
        <p className="lead">{TRACK_NAMES[r.track]}, tested {day(r.day)}, version {r.version.slice(1)}</p>
        <p className="next-step">{nextStep(r)}</p>
      </header>

      {r.whyNot ? <p className="why-not"><strong>Why it {r.valid ? "failed" : "was rejected"}:</strong> {r.whyNot}</p> : null}

      {r.track !== "options" ? (
        <dl className="stats">
          <Stat label="Avg a month" k="avgMonth" value={<TargetBar v={r.avgMonth} />} />
          <Stat label="A year" k="cagr" value={<Signed v={r.cagr} digits={1} />} sub={<>NIFTY 50: {pct(r.benchCagr, 1)}</>} />
          <Stat label="Worst fall" k="worstFall" value={pct(r.worstFall, 1, false)} sub={`limit ${MAX_FALL}%`} />
          <Stat label="Luck score" k="luckT" value={num(r.luckT)} />
          <Stat label="Months up" k="monthsUp" value={pct(r.monthsUp, 0, false)} />
          <Stat label="Worst month" k="worstMonth" value={<Signed v={r.worstMonth} digits={1} />} />
          {r.invested != null ? <Stat label="Invested" k="invested" value={pct(r.invested, 0, false)} /> : null}
          {r.tradesPerMonth != null ? <Stat label="Trades a month" k="tradesPerMonth" value={num(r.tradesPerMonth, 1)} /> : null}
          {r.switchesPerYear != null ? <Stat label="Switches a year" value={num(r.switchesPerYear, 1)} /> : null}
          {r.leadOverRule != null ? <Stat label="vs paper rule" k="leadOverRule" value={<Signed v={r.leadOverRule} digits={1} />} sub="a year" /> : null}
        </dl>
      ) : (
        <div className="scroller">
          <table className="tbl compact">
            <thead><tr><th>Index</th><th className="right">Avg a month</th><th className="right">Holding the index</th>
              <th className="right">Trades a month</th><th className="right">Win rate</th><th className="right">Worst day</th>
              <th className="right">Worst fall</th><th className="right">Luck score</th><th>Result</th></tr></thead>
            <tbody>
              {r.options.map((o) => (
                <tr key={o.underlying}>
                  <td>{o.underlying}</td>
                  <td className="right"><Signed v={o.avgMonth} /></td>
                  <td className="right"><Signed v={o.holdingMonth} /></td>
                  <td className="right">{num(o.tradesPerMonth, 1)}</td>
                  <td className="right">{pct(o.winRate, 0, false)}</td>
                  <td className="right"><Signed v={o.worstDay} digits={1} /></td>
                  <td className="right">{pct(o.worstFall, 1, false)}</td>
                  <td className="right">{num(o.luckT)}</td>
                  <td><Verdict ok={o.passes} label={o.passes ? "Passed" : "Failed"} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {r.trainStart ? <p className="muted small">History tested: {day(r.trainStart)} to {day(r.trainEnd)}, costs included.</p> : null}

      {Object.keys(r.checks).length ? (
        <section className="checks">
          <h2>The pass rule, check by check</h2>
          <ul>
            {Object.entries(r.checks).map(([k, ok]) => (
              <li key={k} className={ok ? "ok" : "bad"}><span aria-hidden>{ok ? "✓" : "✗"}</span> {CHECK_NAMES[k] ?? k}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <YearlyChart yearly={r.yearly} bench={r.benchYearly} />

      {r.exam ? (
        <section className="panel">
          <h2>Final test year</h2>
          <p className="muted">The last year of data was hidden from the AI while it designed this and opened once at the end.</p>
          <dl className="stats">
            <Stat label={r.track === "options" ? "Avg a month" : "That year"} value={<Signed v={r.exam.returnPct} digits={1} />} />
            <Stat label={r.exam.benchName} value={<Signed v={r.exam.benchPct} digits={1} />} />
            {r.exam.worstFall != null ? <Stat label="Worst fall" value={pct(r.exam.worstFall, 1, false)} /> : null}
            <Stat label="Result" value={<Verdict ok={r.exam.ok} label={r.exam.ok ? "Passed" : "Failed"} />} />
          </dl>
          <p className="muted small">{day(r.exam.start)} to {day(r.exam.end)}{r.exam.whyNot ? ` — ${r.exam.whyNot}` : ""}</p>
        </section>
      ) : null}

      {r.paper && !r.paper.pending ? (
        <section className="panel">
          <h2>Paper trading</h2>
          <p>
            {r.paper.sincePct == null ? "Added to paper trading; it has not made its first trade yet." : (
              <>Since it was added: <Signed v={r.paper.sincePct} /> against NIFTY&apos;s {pct(r.paper.benchPct)}.</>
            )}{" "}
            <Link href={`/paper-trading/${r.paper.key}/`}>Open its paper account</Link>
          </p>
        </section>
      ) : null}

      <div className="prose-grid">
        <Prose title="What it does" text={r.description} />
        <Prose title="The idea behind it" text={r.hypothesis} />
        <Prose title="What changed from the version before" text={r.changeNote} />
        <Prose title="What worked" text={r.whyWorked} />
        <Prose title="What went wrong" text={r.whyFailed} />
        <Prose title="What the AI learned" text={r.lessons} />
        {r.error ? <Prose title="Why the checker rejected it" text={r.error} /> : null}
      </div>

      {r.rules ? (
        <details className="rules">
          <summary>Exact rules (as the computer runs them)</summary>
          <pre>{JSON.stringify(r.rules, null, 2)}</pre>
        </details>
      ) : null}
    </article>
  );
}
