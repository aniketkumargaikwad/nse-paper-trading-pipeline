// Shapes shared by the server-side loader (lib/data.ts) and the client tables.

export type Track = "index" | "stocks" | "options";

export interface PaperLink {
  key: string;
  title: string;
  sincePct: number | null;
  benchPct: number | null;
  state: string;
  verdict: string;
  pending: boolean;              // added to paper trading, account not built yet (tonight's run does it)
}

export interface OptionsIndex {
  underlying: string;
  avgMonth: number | null;
  holdingMonth: number | null;
  tradesPerMonth: number | null;
  worstDay: number | null;
  worstFall: number | null;
  winRate: number | null;
  luckT: number | null;
  passes: boolean;
  whyNot: string | null;
}

export interface Exam {
  start: string | null;
  end: string | null;
  returnPct: number | null;      // the year's return
  benchPct: number | null;       // NIFTY 50 (or the rule it must beat) over the same year
  benchName: string;
  worstFall: number | null;
  ok: boolean;
  whyNot: string | null;
}

export interface ResearchRow {
  id: string;
  track: Track;
  day: string;
  version: string;
  title: string;
  name: string | null;
  description: string;
  hypothesis: string;
  lessons: string;
  changeNote: string;
  whyFailed: string;
  whyWorked: string;
  valid: boolean;
  error: string | null;
  passed: boolean;
  whyNot: string | null;
  avgMonth: number | null;       // % a month, training years
  cagr: number | null;           // % a year
  benchCagr: number | null;      // NIFTY 50 % a year, same years
  worstFall: number | null;
  luckT: number | null;
  invested: number | null;       // % of days invested
  monthsUp: number | null;
  worstMonth: number | null;
  tradesPerMonth: number | null;
  switchesPerYear: number | null;
  yearsBeating: number | null;
  leadOverRule: number | null;   // stocks: % a year ahead of the paper-traded momentum rule
  trainStart: string | null;
  trainEnd: string | null;
  yearly: Record<string, number>;
  benchYearly: Record<string, number>;
  checks: Record<string, boolean>;
  options: OptionsIndex[];
  exam: Exam | null;
  paper: PaperLink | null;
  rules: unknown;
}

export interface Trip {
  what: string;
  opened: string;
  closed: string | null;
  returnPct: number;
  pnl: number;
  boughtAt: number | null;
  last: number | null;
}

export interface PaperBook {
  key: string;
  kind: string;
  title: string;
  training: string;
  start: string;
  completeThrough: string | null;
  state: string;
  running: boolean;
  capital: number;
  value: number;
  benchName: string;
  benchValue: number;
  sincePct: number | null;
  benchPct: number | null;
  leadPts: number | null;
  avgMonth: number | null;
  months: { month: string; pct: number }[];
  closedTrades: number;
  wins: number;
  winRate: number | null;
  profitFactor: number | null;
  rewardRisk: number | null;
  tradesPerMonth: number | null;
  worstFall: number | null;
  verdict: string;
  verdictDetail: string;
  review6m: string;
  review12m: string;
  daysRunning: number;
  equity: { day: string; value: number; bench: number | null }[];
  holdings: Trip[];
  trips: Trip[];
  research: { id: string; track: Track; title: string } | null;
  source: string;                // where it came from, in words
}

export interface JournalNote {
  id: string;
  track: "index" | "stocks" | "options" | "single-stock";
  day: string;
  title: string;
  body: string;
}

export interface Overview {
  generatedAt: string;
  tested: number;
  passedHistory: number;
  passedExam: number;
  paperRunning: number;
  paperWaiting: number;
  passed6m: number;
  passed12m: number;
  lastResearch: Record<Track, string | null>;
  priceCheck: { last: string | null; compared: number; filled: number } | null;
}
