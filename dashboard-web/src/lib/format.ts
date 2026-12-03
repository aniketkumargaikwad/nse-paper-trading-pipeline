export const TARGET_MONTH = 1.5;   // % a month: the goal the research works toward
export const MAX_FALL = 35;        // % worst fall the research accepts

export function pct(v: number | null | undefined, digits = 2, sign = true): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const s = v.toFixed(digits);
  return `${sign && v > 0 ? "+" : ""}${s}%`;
}

export function num(v: number | null | undefined, digits = 2): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toFixed(digits);
}

/** Indian grouping: 1051918 -> "₹10,51,918". */
export function rupees(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const n = Math.round(Math.abs(v)).toString();
  let head = n.slice(0, -3);
  const tail = n.slice(-3);
  const groups: string[] = [];
  while (head.length > 2) { groups.unshift(head.slice(-2)); head = head.slice(0, -2); }
  if (head) groups.unshift(head);
  return `${v < 0 ? "-" : ""}₹${[...groups, tail].join(",")}`;
}

export function price(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toLocaleString("en-IN", { maximumFractionDigits: v < 10000 ? 2 : 0, minimumFractionDigits: v < 10000 ? 2 : 0 });
}

export function day(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.slice(0, 10) + "T00:00:00Z");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function shortDay(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.slice(0, 10) + "T00:00:00Z");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function monthName(ym: string): string {
  const d = new Date(ym + "-01T00:00:00Z");
  return d.toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" });
}

export function tone(v: number | null | undefined): "up" | "down" | "flat" {
  if (v == null || !Number.isFinite(v) || Math.abs(v) < 1e-9) return "flat";
  return v > 0 ? "up" : "down";
}

export const TRACK_NAMES = {
  index: "Index plans",
  stocks: "Stock momentum",
  options: "Options",
  "single-stock": "Single-stock rules",
} as const;

export const TRACK_PATHS = { index: "/index-plans", stocks: "/stock-momentum", options: "/options" } as const;
