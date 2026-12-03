// Reads the research and paper-trading files the GitHub jobs commit (../research/...) and turns
// them into the rows the site shows. Runs at build time only: the site is static, and Vercel
// rebuilds it on every push, so it is as fresh as the last job.
import fs from "node:fs";
import path from "node:path";
import type {
  Exam, JournalNote, OptionsIndex, Overview, PaperBook, PaperLink, ResearchRow, Track, Trip,
} from "./types";

const REPO = path.resolve(process.cwd(), "..");
const J = (...p: string[]) => path.join(REPO, "research", "journal", ...p);

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// Python's json writes NaN / Infinity for a missing number, which JSON.parse refuses: the
// whole BANKNIFTY options book was dropped for one NaN until this read them as null.
function parse(text: string): unknown {
  return JSON.parse(text.replace(/(?<=[[,:]\s*)-?(NaN|Infinity)(?=\s*[,\]}])/g, "null"));
}

function readJson<T = Raw>(file: string, fallback: T): T {
  try { return parse(fs.readFileSync(file, "utf-8")) as T; } catch { return fallback; }
}

function readJsonl(file: string): Raw[] {
  try {
    return fs.readFileSync(file, "utf-8").split("\n").filter((l) => l.trim()).map((l) => parse(l) as Raw);
  } catch { return []; }
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

// ---------------------------------------------------------------- paper books ------------

// The paper-trading review rule, fixed on 21 Oct 2026 (research/paper_books.py, docs/TRACKING.md).
const STOP_FALL = 30, DROP_BEHIND = 5, MIN_TRADES = 20;
const COUNTS_TRADES = ["stock", "options"];

function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function reviewDates(start: string): [string, string] {
  if (start <= "2026-10-31") return ["2027-04-21", "2027-10-21"];
  return [addDays(start, 182), addDays(start, 365)];
}

function trip(t: Raw): Trip {
  return {
    what: str(t.what), opened: str(t.opened), closed: t.closed ?? null,
    returnPct: num(t.return_pct) ?? 0, pnl: num(t.pnl) ?? 0,
    boughtAt: num(t.bought_at), last: num(t.last),
  };
}

const BOOK_SOURCE: Record<string, string> = {
  stock: "Stock research (Sep 2026), chosen by you",
  rotation: "Stock momentum research",
  options: "Options research",
  index: "NSE factor-index check",
  alloc: "Index research",
};

function book(b: Raw): PaperBook {
  const running = b.state === "running" && Array.isArray(b.equity) && b.equity.length > 0;
  const capital = num(b.capital) ?? 0;
  const value = num(b.value) ?? capital;
  const benchValue = num(b.nifty_hold) ?? capital;
  const equity = (b.equity ?? []).map((r: Raw[]) => ({
    day: String(r[0]), value: Number(r[1]), bench: r.length > 2 && r[2] != null ? Number(r[2]) : null,
  }));
  // Worst fall: the deepest drop from a high, on the book's own daily values.
  let peak = equity[0]?.value ?? capital, fall = 0;
  for (const e of equity) { peak = Math.max(peak, e.value); fall = Math.max(fall, 100 * (1 - e.value / peak)); }
  // Calendar months since it started; the first from its start, the last so far.
  const ends = new Map<string, number>();
  for (const e of equity) ends.set(e.day.slice(0, 7), e.value);
  const months: { month: string; pct: number }[] = [];
  let prev = capital;
  for (const [m, v] of [...ends.entries()].sort()) { months.push({ month: m, pct: 100 * (v / prev - 1) }); prev = v; }
  const trips = (b.round_trips ?? []).map(trip);
  const closed = trips.filter((t: Trip) => t.closed);
  const wins = closed.filter((t: Trip) => t.pnl > 0).map((t: Trip) => t.pnl);
  const losses = closed.filter((t: Trip) => t.pnl <= 0).map((t: Trip) => -t.pnl);
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  const through = b.complete_through ?? b.as_of ?? b.start;
  const days = Math.max(1, Math.round((Date.parse(through) - Date.parse(b.start)) / 864e5));
  const since = running ? 100 * (value / capital - 1) : null;
  const bench = running ? 100 * (benchValue / capital - 1) : null;
  const lead = since != null && bench != null ? since - bench : null;
  const [r6, r12] = reviewDates(b.start);

  // The verdict, as research/paper_books.scorecard gives it.
  let verdict = "not started", detail = str(b.state);
  if (running && lead != null) {
    const trades = COUNTS_TRADES.includes(b.kind) ? closed.length : null;
    if (fall > STOP_FALL) { verdict = "STOP"; detail = `fell ${fall.toFixed(1)}% from its high (limit ${STOP_FALL}%)`; }
    else if (through >= r12) { verdict = lead > 0 ? "PASSED" : "FAILED"; detail = `12-month review: ${lead.toFixed(1)} points against its benchmark`; }
    else if (through >= r6) {
      if (trades != null && trades < MIN_TRADES) { verdict = "waiting"; detail = `only ${trades} closed trades: judged at 12 months`; }
      else if (lead < -DROP_BEHIND) { verdict = "DROP"; detail = `${lead.toFixed(1)} points behind its benchmark at 6 months`; }
      else { verdict = "on track"; detail = `6-month review passed; final review ${r12}`; }
    } else { verdict = "too early"; detail = `first review ${r6}`; }
  }

  return {
    key: b.key, kind: b.kind, title: b.title, training: str(b.training), start: b.start,
    completeThrough: b.complete_through ?? null, state: str(b.state), running, capital, value,
    benchName: b.benchmark ?? "NIFTY 50", benchValue, sincePct: since, benchPct: bench, leadPts: lead,
    avgMonth: months.length ? sum(months.map((m) => m.pct)) / months.length : null, months,
    closedTrades: closed.length, wins: wins.length,
    winRate: closed.length ? (100 * wins.length) / closed.length : null,
    profitFactor: losses.length && sum(losses) > 0 ? sum(wins) / sum(losses) : null,
    rewardRisk: wins.length && losses.length && sum(losses) > 0
      ? sum(wins) / wins.length / (sum(losses) / losses.length) : null,
    tradesPerMonth: running ? closed.length / (days / 30.44) : null,
    worstFall: running ? fall : null, verdict, verdictDetail: detail, review6m: r6, review12m: r12,
    daysRunning: running ? days : 0, equity,
    holdings: trips.filter((t: Trip) => !t.closed), trips,
    research: null, source: BOOK_SOURCE[b.kind] ?? b.kind,
  };
}

function momentumBook(m: Raw): Raw {
  // research/journal/momentum/paper.json in a book's shape (research.paper_books.from_momentum).
  const running = m.state === "invested" || m.state === "cash";
  return {
    key: "momentum-30", kind: "index", title: "Momentum 30 + the cash rule",
    training: "17.5% a year 2009-Oct 2025, worst fall 23%; NSE's real index",
    start: m.start, as_of: m.as_of, complete_through: running ? m.as_of : null,
    capital: m.capital, value: m.value, nifty_hold: m.nifty_hold,
    state: running ? "running" : (m.state ?? "not started"),
    equity: (m.equity ?? []).map((r: unknown[]) => [r[0], r[1], r[3] ?? null]),
    round_trips: [],
  };
}

export function paperBooks(): PaperBook[] {
  const dir = J("paper");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json") && !f.startsWith("_")) : [];
  const raw = files.map((f) => readJson(path.join(dir, f), {} as Raw)).filter((b) => b.key);
  const momentum = readJson(J("momentum", "paper.json"), null as Raw | null);
  if (momentum) raw.unshift(momentumBook(momentum));
  return raw.map(book).sort((a, b) =>
    Number(b.running) - Number(a.running) || (b.sincePct ?? -999) - (a.sincePct ?? -999));
}

// ---------------------------------------------------------------- research ---------------

// Which research version each paper book trades. Promoted books carry the version's own name;
// the books listed by hand in research/paper_books.BOOKS are matched here.
const PENDING = new Map<string, string>();     // promoted key -> title, before its first nightly update

function paperIndex(): Map<string, string> {
  const map = new Map<string, string>([
    ["stocks:2026-11-12:3.2", "rotation-12-0"],
    ["stocks:2026-11-10:1.1", "rotation-12-0"],
    ["stocks:2026-10-20:2.1", "rotation-12-own-trend"],
  ]);
  for (const r of readJson(path.join(REPO, "research", "paper", "promoted.json"), [] as Raw[])) {
    const kind = r.kind ?? "alloc";
    PENDING.set(r.key, r.title);
    if (kind === "rotation") {
      const m = /^rotation-(\d{4})(\d{2})(\d{2})-(\d+)-(\d+)$/.exec(r.key);
      if (m) map.set(`stocks:${m[1]}-${m[2]}-${m[3]}:${m[4]}.${m[5]}`, r.key);
    } else {
      const name = r.document?.name;
      if (name) map.set(`name:${name}`, r.key);
    }
  }
  return map;
}

function exams(track: string): Map<string, Raw> {
  return new Map(readJsonl(J(track, "exams.jsonl")).map((e) => [e.strategy_name, e]));
}

function indexExam(e: Raw | undefined): Exam | null {
  if (!e) return null;
  const s = e.strategy ?? {};
  return { start: s.start ?? null, end: s.end ?? null, returnPct: num(s.cagr_pct), benchPct: num(s.bench_cagr_pct),
           benchName: "NIFTY 50", worstFall: num(s.worst_fall_pct), ok: !!e.ok, whyNot: e.why_not ?? null };
}

function stocksExam(e: Raw | undefined): Exam | null {
  if (!e) return null;
  const s = e.strategy ?? {}, b = e.baseline ?? {};
  const ok = (num(s.cagr_pct) ?? 0) > (num(b.cagr_pct) ?? 0);
  return { start: s.start ?? null, end: s.end ?? null, returnPct: num(s.cagr_pct), benchPct: num(b.cagr_pct),
           benchName: "the paper-traded momentum rule", worstFall: num(s.worst_fall_pct), ok,
           whyNot: ok ? null : "did not beat the momentum rule already paper-traded" };
}

function base(track: Track, r: Raw): Omit<ResearchRow, "id"> {
  return {
    track, day: r.day, version: `v${r.idea_no}.${r.version_no}`, title: str(r.title) || "(no title)",
    name: r.strategy_name ?? null, description: str(r.description), hypothesis: str(r.hypothesis),
    lessons: str(r.lessons), changeNote: str(r.change_note), whyFailed: str(r.why_failed),
    whyWorked: str(r.why_worked), valid: r.valid === true || r.valid === "True", error: r.error ?? null,
    passed: false, whyNot: null, avgMonth: null, cagr: null, benchCagr: null, worstFall: null, luckT: null,
    invested: null, monthsUp: null, worstMonth: null, tradesPerMonth: null, switchesPerYear: null,
    yearsBeating: null, leadOverRule: null, trainStart: null, trainEnd: null, yearly: {}, benchYearly: {},
    checks: {}, options: [], exam: null, paper: null, rules: r.strategy ?? null,
  };
}

function research(): ResearchRow[] {
  const rows: ResearchRow[] = [];
  const allocExams = exams("alloc"), rotExams = exams("rotation"), optExams = exams("options");

  for (const r of readJsonl(J("alloc", "ledger.jsonl"))) {
    const t = r.training ?? {}, p = t.plan ?? {};
    rows.push({
      ...base("index", r), id: "",
      passed: !!t.passes, whyNot: t.why_not ?? (r.error ? str(r.error) : null),
      avgMonth: num(p.avg_month_pct), cagr: num(p.cagr_pct), benchCagr: num(p.bench_cagr_pct),
      worstFall: num(p.worst_fall_pct), luckT: num(p.alpha_t), invested: num(p.invested_pct),
      monthsUp: num(p.months_up_pct), worstMonth: num(p.worst_month_pct),
      switchesPerYear: num(p.switches_per_year), yearsBeating: num(p.years_beating_pct),
      trainStart: p.start ?? null, trainEnd: p.end ?? null, yearly: p.yearly ?? {}, benchYearly: p.bench_yearly ?? {},
      checks: t.checks ?? {}, exam: indexExam(allocExams.get(r.strategy_name)),
    });
  }

  for (const r of readJsonl(J("rotation", "ledger.jsonl"))) {
    const t = r.training ?? {}, s = t.strategy ?? {}, vs = t.versus_baseline ?? {};
    rows.push({
      ...base("stocks", r), id: "",
      passed: !!t.passes, whyNot: t.why_not ?? (r.error ? str(r.error) : null),
      avgMonth: num(s.avg_month_pct), cagr: num(s.cagr_pct), benchCagr: num(s.bench_cagr_pct),
      worstFall: num(s.worst_fall_pct), luckT: num(vs.luck_t), monthsUp: num(s.months_up_pct),
      worstMonth: num(s.worst_month_pct), tradesPerMonth: num(s.trades_per_month),
      invested: s.months_in_cash_pct != null ? 100 - s.months_in_cash_pct : null,
      yearsBeating: num(s.years_beating_pct), leadOverRule: num(vs.cagr_lead_pct),
      trainStart: s.start ?? null, trainEnd: s.end ?? null, yearly: s.yearly ?? {}, benchYearly: s.bench_yearly ?? {},
      exam: stocksExam(rotExams.get(r.strategy_name)),
    });
  }

  for (const r of readJsonl(J("options", "ledger.jsonl"))) {
    const idx: OptionsIndex[] = (r.training?.indexes ?? []).map((i: Raw) => ({
      underlying: i.underlying, avgMonth: num(i.avg_month_pct), holdingMonth: num(i.avg_holding_month_pct),
      tradesPerMonth: num(i.trades_per_month), worstDay: num(i.worst_day_pct), worstFall: num(i.worst_fall_pct),
      winRate: num(i.win_rate_pct), luckT: num(i.edge_t), passes: !!i.passes, whyNot: i.why_not ?? null,
    }));
    const best = [...idx].sort((a, b) => Number(b.passes) - Number(a.passes) || (b.avgMonth ?? -99) - (a.avgMonth ?? -99))[0];
    const e = optExams.get(r.strategy_name);
    rows.push({
      ...base("options", r), id: "",
      passed: idx.some((i) => i.passes),
      whyNot: idx.some((i) => i.passes) ? null : (idx.map((i) => `${i.underlying}: ${i.whyNot}`).join("; ") || str(r.error) || null),
      avgMonth: best?.avgMonth ?? null, worstFall: best?.worstFall ?? null, luckT: best?.luckT ?? null,
      tradesPerMonth: best?.tradesPerMonth ?? null, options: idx,
      exam: e ? { start: e.start ?? null, end: e.end ?? null, returnPct: num(e.avg_month_pct),
                  benchPct: num(e.avg_holding_month_pct), benchName: `holding ${e.underlying}`,
                  worstFall: num(e.worst_fall_pct), ok: !!e.beat_holding,
                  whyNot: e.beat_holding ? null : "did not beat holding the index" } : null,
    });
  }

  // Ids: the version's own name where it has one, made unique.
  const seen = new Set<string>();
  for (const r of rows) {
    let id = (r.name ?? `${r.track}-${r.day}-${r.version}`).replace(/[^A-Za-z0-9._-]/g, "-");
    while (seen.has(id)) id += "-b";
    seen.add(id);
    r.id = id;
  }
  return rows;
}

let cache: { research: ResearchRow[]; paper: PaperBook[] } | null = null;

export function load(): { research: ResearchRow[]; paper: PaperBook[] } {
  if (cache) return cache;
  const rows = research();
  const books = paperBooks();
  const byKey = new Map(books.map((b) => [b.key, b]));
  const links = paperIndex();
  for (const r of rows) {
    const key = links.get(`name:${r.name}`) ?? links.get(`${r.track}:${r.day}:${r.version.slice(1)}`);
    const b = key ? byKey.get(key) : undefined;
    if (b) {
      const link: PaperLink = { key: b.key, title: b.title, sincePct: b.sincePct, benchPct: b.benchPct,
                                state: b.state, verdict: b.verdict, pending: false };
      r.paper = link;
      if (!b.research) b.research = { id: r.id, track: r.track, title: r.title };
    } else if (key && PENDING.has(key)) {
      r.paper = { key, title: PENDING.get(key) ?? r.title, sincePct: null, benchPct: null,
                  state: "added; its paper account starts with tonight's update", verdict: "not started", pending: true };
    }
  }
  cache = { research: rows, paper: books };
  return cache;
}

export function researchFor(track: Track): ResearchRow[] {
  return load().research.filter((r) => r.track === track).sort((a, b) =>
    b.day.localeCompare(a.day) || b.version.localeCompare(a.version));
}

// ---------------------------------------------------------------- journal ----------------

export function journal(): JournalNote[] {
  const notes: JournalNote[] = [];
  const add = (dir: string, track: JournalNote["track"]) => {
    if (!fs.existsSync(dir)) return;
    for (const f of fs.readdirSync(dir)) {
      if (!/^\d{4}-\d{2}-\d{2}\.md$/.test(f)) continue;
      const body = fs.readFileSync(path.join(dir, f), "utf-8");
      const title = (/^#\s+(.+)$/m.exec(body)?.[1] ?? f).trim();
      notes.push({ id: `${track}-${f.slice(0, 10)}`, track, day: f.slice(0, 10), title,
                   body: body.replace(/^#\s+.+\n/, "") });
    }
  };
  add(J(), "single-stock");
  add(J("alloc"), "index");
  add(J("rotation"), "stocks");
  add(J("options"), "options");
  return notes.sort((a, b) => b.day.localeCompare(a.day) || a.track.localeCompare(b.track));
}

// ---------------------------------------------------------------- overview ---------------

export function overview(): Overview {
  const { research: rows, paper } = load();
  const valid = rows.filter((r) => r.valid);
  const last = (t: Track) => rows.filter((r) => r.track === t).map((r) => r.day).sort().at(-1) ?? null;
  const pc = readJson(J("paper", "_price_check.json"), null as Raw | null);
  return {
    generatedAt: new Date().toISOString(),
    tested: valid.length,
    passedHistory: valid.filter((r) => r.passed).length,
    passedExam: valid.filter((r) => r.passed && r.exam?.ok).length,
    paperRunning: paper.filter((b) => b.running).length,
    paperWaiting: paper.filter((b) => !b.running).length + rows.filter((r) => r.paper?.pending).length,
    passed6m: paper.filter((b) => ["on track", "PASSED"].includes(b.verdict)).length,
    passed12m: paper.filter((b) => b.verdict === "PASSED").length,
    lastResearch: { index: last("index"), stocks: last("stocks"), options: last("options") },
    priceCheck: pc ? { last: pc.last ?? null, compared: pc.compared ?? 0, filled: pc.filled ?? 0 } : null,
  };
}
