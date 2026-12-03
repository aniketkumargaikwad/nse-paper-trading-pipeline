import Link from "next/link";
import { ReviewBadge, Signed, TargetBar, Verdict } from "@/components/bits";
import { load, overview } from "@/lib/data";
import { MAX_FALL, TARGET_MONTH, TRACK_NAMES, TRACK_PATHS, day, pct, shortDay } from "@/lib/format";

export default function Home() {
  const o = overview();
  const { research, paper } = load();
  const valid = research.filter((r) => r.valid);
  const stages = [
    { n: o.tested, label: "Strategy versions tested", note: "on 17+ years of history", href: "/index-plans/" },
    { n: o.passedHistory, label: "Passed the history test", note: `${TARGET_MONTH}%+ a month, fall within ${MAX_FALL}%, not luck`, href: "/index-plans/" },
    { n: o.passedExam, label: "Also passed the final year", note: "the hidden, most recent year", href: "/index-plans/" },
    { n: o.paperRunning, label: "Paper trading now", note: o.paperWaiting ? `${o.paperWaiting} more waiting to start` : "none waiting to start", href: "/paper-trading/" },
    { n: o.passed6m, label: "Passed the 6-month paper review", note: "first review: Apr 2027", href: "/paper-trading/" },
    { n: o.passed12m, label: "Ready for real money", note: "passed the 12-month review", href: "/paper-trading/" },
  ];
  const ready = o.passed12m > 0;
  // The closest to the goal: passed, highest average month, inside the fall limit.
  const closest = valid.filter((r) => r.passed).sort((a, b) => (b.avgMonth ?? 0) - (a.avgMonth ?? 0)).slice(0, 6);
  const running = paper.filter((b) => b.running).sort((a, b) => (b.sincePct ?? -99) - (a.sincePct ?? -99));
  const recent = [...research].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 8);

  return (
    <>
      <section className="hero">
        <h1>{ready ? "A strategy has earned a real-money discussion." : "Nothing is ready for real money yet."}</h1>
        <p className="lead">
          A strategy has to pass every stage below, in order, before it is worth risking real money. The goal is
          {" "}{TARGET_MONTH}% a month with a worst fall no deeper than {MAX_FALL}%.
        </p>
        <ol className="pipeline" aria-label="Stages to real money">
          {stages.map((s, i) => (
            <li key={s.label} className={s.n > 0 ? "reached" : ""}>
              <Link href={s.href}>
                <span className="stage-n">{s.n}</span>
                <span className="stage-label">{s.label}</span>
                <span className="stage-note">{s.note}</span>
                <span className="stage-step" aria-hidden>{i + 1}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <div className="home-grid">
        <section>
          <div className="section-head">
            <h2>Paper accounts</h2>
            <Link href="/paper-trading/">All paper trading</Link>
          </div>
          <table className="tbl compact">
            <thead><tr><th>Strategy</th><th className="right">Since added</th><th className="right">Index</th><th>Verdict</th></tr></thead>
            <tbody>
              {running.slice(0, 8).map((b) => (
                <tr key={b.key}>
                  <td><Link href={`/paper-trading/${b.key}/`}>{b.title}</Link><span className="sub">since {shortDay(b.start)}</span></td>
                  <td className="right"><Signed v={b.sincePct} /></td>
                  <td className="right muted"><Signed v={b.benchPct} /></td>
                  <td><ReviewBadge verdict={b.verdict} lead={b.leadPts} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section>
          <div className="section-head">
            <h2>Closest to the goal</h2>
            <Link href="/index-plans/">All research</Link>
          </div>
          <table className="tbl compact">
            <thead><tr><th>Strategy</th><th>Avg a month</th><th className="right">Worst fall</th><th>Final year</th></tr></thead>
            <tbody>
              {closest.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`${TRACK_PATHS[r.track]}/${r.id}/`}>{r.title}</Link><span className="sub">{TRACK_NAMES[r.track]}, {shortDay(r.day)}</span></td>
                  <td><TargetBar v={r.avgMonth} /></td>
                  <td className="right num">{pct(r.worstFall, 1, false)}</td>
                  <td>{r.exam ? <Verdict ok={r.exam.ok} label={r.exam.ok ? "Passed" : "Failed"} /> : <span className="muted">Not opened</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section>
        <div className="section-head">
          <h2>Latest research</h2>
          <Link href="/journal/">Research journal</Link>
        </div>
        <ul className="feed">
          {recent.map((r) => (
            <li key={r.id}>
              <span className="feed-day">{shortDay(r.day)}</span>
              <Verdict ok={r.valid ? r.passed : false} label={r.valid ? (r.passed ? "Passed" : "Failed") : "Rejected"} />
              <Link href={`${TRACK_PATHS[r.track]}/${r.id}/`}>{r.title}</Link>
              <span className="muted small">{TRACK_NAMES[r.track]}{r.avgMonth != null ? `, ${pct(r.avgMonth)} a month` : ""}</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="muted small footnote">
        Updated {day(o.generatedAt)}. Last research: index plans {day(o.lastResearch.index)}, options {day(o.lastResearch.options)},
        stock momentum {day(o.lastResearch.stocks)}.
        {o.priceCheck ? ` Paper prices checked against NSE's official closing prices up to ${day(o.priceCheck.last)} (${o.priceCheck.compared.toLocaleString("en-IN")} prices).` : ""}
        {" "}No real money is used anywhere on this site.
      </p>
    </>
  );
}
