import Link from "next/link";
import { GLOSSARY } from "@/lib/glossary";
import { TARGET_MONTH, pct, tone } from "@/lib/format";

export function Signed({ v, digits = 2, className = "" }: { v: number | null | undefined; digits?: number; className?: string }) {
  return <span className={`num ${tone(v)} ${className}`}>{pct(v, digits)}</span>;
}

export function Verdict({ ok, label }: { ok: boolean | null; label: string }) {
  const cls = ok == null ? "badge badge-wait" : ok ? "badge badge-pass" : "badge badge-fail";
  return <span className={cls}>{label}</span>;
}

const REVIEW_OK = ["PASSED", "on track"];
const REVIEW_BAD = ["STOP", "DROP", "FAILED"];

export function ReviewBadge({ verdict, lead }: { verdict: string; lead?: number | null }) {
  if (REVIEW_OK.includes(verdict)) return <Verdict ok={true} label={verdict === "PASSED" ? "Passed 12-month review" : "Passed 6-month review"} />;
  if (REVIEW_BAD.includes(verdict)) return <Verdict ok={false} label={verdict === "STOP" ? "Stopped: fell too far" : verdict === "DROP" ? "Dropped at 6 months" : "Failed 12-month review"} />;
  if (verdict === "not started") return <Verdict ok={null} label="Not trading yet" />;
  const ahead = lead != null && lead >= 0;
  return <Verdict ok={lead == null ? null : ahead} label={lead == null ? "Too early" : ahead ? "Ahead of index so far" : "Behind index so far"} />;
}

/** A small bar: the month's return against the 1.5% target line. */
export function TargetBar({ v }: { v: number | null | undefined }) {
  if (v == null || !Number.isFinite(v)) return <span className="muted">—</span>;
  const max = 3;
  const w = Math.max(0, Math.min(1, Math.abs(v) / max)) * 100;
  const hit = v >= TARGET_MONTH;
  return (
    <span className="target" title={`${pct(v)} a month; the goal is ${TARGET_MONTH}%`}>
      <span className={`num ${tone(v)}`}>{pct(v)}</span>
      <span className="target-track" aria-hidden>
        <span className={`target-fill ${v < 0 ? "neg" : hit ? "hit" : "short"}`} style={{ width: `${w}%` }} />
        <span className="target-mark" style={{ left: `${(TARGET_MONTH / max) * 100}%` }} />
      </span>
    </span>
  );
}

export function Tip({ k, children }: { k: string; children: React.ReactNode }) {
  const text = GLOSSARY[k];
  if (!text) return <>{children}</>;
  return (
    <span className="tip" tabIndex={0}>
      {children}
      <span className="tip-mark" aria-hidden>?</span>
      <span className="tip-body" role="tooltip">{text}</span>
    </span>
  );
}

export function Stat({ label, value, k, sub }: { label: string; value: React.ReactNode; k?: string; sub?: React.ReactNode }) {
  return (
    <div className="stat">
      <dt>{k ? <Tip k={k}>{label}</Tip> : label}</dt>
      <dd>{value}</dd>
      {sub ? <div className="stat-sub">{sub}</div> : null}
    </div>
  );
}

export function PageHead({ title, lead, children }: { title: string; lead?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="page-head">
      <h1>{title}</h1>
      {lead ? <p className="lead">{lead}</p> : null}
      {children}
    </header>
  );
}

export function Back({ href, label }: { href: string; label: string }) {
  return <Link className="back" href={href}>← {label}</Link>;
}

export function Prose({ title, text }: { title: string; text?: string | null }) {
  if (!text) return null;
  return (
    <section className="prose-block">
      <h3>{title}</h3>
      <p>{text}</p>
    </section>
  );
}
