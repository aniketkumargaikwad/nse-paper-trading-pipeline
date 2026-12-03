"use client";

import { useEffect, useState } from "react";

const REPO = "aniketkumargaikwad/nse-paper-trading-pipeline";

// Must match .github/workflows (scripts/watchdog.py keeps the same list).
const JOBS = [
  { file: "research.yml", name: "Index research", when: "Tue, Thu, Sat mornings", sends: "Index research bot" },
  { file: "fno-research.yml", name: "Options research", when: "Mon, Wed, Fri mornings", sends: "Options research bot" },
  { file: "fno-daily.yml", name: "Options data", when: "Weekday evenings", sends: "Alerts only" },
  { file: "momentum-paper.yml", name: "Momentum paper account", when: "Weekday evenings", sends: "Alerts only" },
  { file: "paper-books.yml", name: "Paper books", when: "Weekday evenings; weekly message on Fridays", sends: "Paper trading bot" },
  { file: "recover-prices.yml", name: "Price recovery", when: "Sunday nights", sends: "Alerts only" },
  { file: "watchdog.yml", name: "Watchdog", when: "Every 2 hours", sends: "Alerts bot, when it fixes something" },
];

interface Run {
  id: number; html_url: string; created_at: string; updated_at: string; event: string;
  status: string; conclusion: string | null; run_attempt: number;
}

type State = { runs: Run[]; error?: string } | null;

function ago(iso: string): string {
  const h = (Date.now() - Date.parse(iso)) / 36e5;
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min ago`;
  if (h < 48) return `${Math.round(h)} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

function badge(r: Run | undefined) {
  if (!r) return <span className="badge badge-wait">No runs</span>;
  if (r.status !== "completed") return <span className="badge badge-wait">Running</span>;
  if (r.conclusion === "success") return <span className="badge badge-pass">Worked</span>;
  if (r.conclusion === "cancelled" || r.conclusion === "skipped") return <span className="badge badge-wait">{r.conclusion}</span>;
  return <span className="badge badge-fail">Failed</span>;
}

export default function Health() {
  const [data, setData] = useState<Record<string, State>>({});

  useEffect(() => {
    let live = true;
    for (const j of JOBS) {
      fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${j.file}/runs?per_page=12`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status === 403 ? "GitHub's hourly limit for this browser was reached; try again in an hour" : `GitHub answered ${r.status}`))))
        .then((d) => live && setData((s) => ({ ...s, [j.file]: { runs: d.workflow_runs ?? [] } })))
        .catch((e: Error) => live && setData((s) => ({ ...s, [j.file]: { runs: [], error: e.message } })));
    }
    return () => { live = false; };
  }, []);

  return (
    <div className="health">
      {JOBS.map((j) => {
        const st = data[j.file];
        const runs = st?.runs ?? [];
        const last = runs[0];
        const fails = runs.filter((r) => r.status === "completed" && r.conclusion === "failure").length;
        return (
          <section key={j.file} className="health-row">
            <div className="health-main">
              <h3>{j.name}</h3>
              <p className="muted small">{j.when}. Messages: {j.sends}.</p>
            </div>
            <div className="health-last">
              {st === undefined ? <span className="muted">Checking…</span> : st?.error ? <span className="muted small">{st.error}</span> : (
                <>
                  {badge(last)}
                  {last ? <a className="small" href={last.html_url} target="_blank" rel="noreferrer">{ago(last.created_at)}{last.event === "workflow_dispatch" ? " (started by hand or by the watchdog)" : ""}</a> : null}
                </>
              )}
            </div>
            <div className="health-strip" aria-label={`Last ${runs.length} runs, newest first: ${fails} failed`}>
              {runs.map((r) => (
                <a key={r.id} href={r.html_url} target="_blank" rel="noreferrer"
                   className={`dot ${r.status !== "completed" ? "wait" : r.conclusion === "success" ? "ok" : r.conclusion === "cancelled" ? "wait" : "bad"}`}
                   title={`${new Date(r.created_at).toLocaleString("en-IN")}: ${r.status === "completed" ? r.conclusion : r.status}${r.run_attempt > 1 ? " (re-run)" : ""}`} />
              ))}
            </div>
          </section>
        );
      })}
      <p className="muted small">Live from GitHub. Each dot is one run, newest on the left; hover for its date. A failed run sends a message to the alerts bot, and the watchdog re-runs it once.</p>
    </div>
  );
}
