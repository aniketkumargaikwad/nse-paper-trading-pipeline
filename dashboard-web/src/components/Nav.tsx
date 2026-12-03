"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/paper-trading/", label: "Paper trading" },
  { href: "/index-plans/", label: "Index plans" },
  { href: "/options/", label: "Options" },
  { href: "/stock-momentum/", label: "Stock momentum" },
  { href: "/journal/", label: "Research journal" },
  { href: "/health/", label: "System health" },
  { href: "/guide/", label: "How it works" },
];

export default function Nav() {
  const path = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("theme") as "light" | "dark" | null;
      if (saved) { setTheme(saved); document.documentElement.dataset.theme = saved; }
    } catch { /* private mode */ }
  }, []);
  useEffect(() => setOpen(false), [path]);

  function toggle() {
    const dark = theme ? theme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    const next = dark ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch { /* private mode */ }
  }

  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href.replace(/\/$/, "")));

  return (
    <nav className={`nav ${open ? "open" : ""}`} aria-label="Sections">
      <div className="nav-top">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden />
          <span>Strategy lab<small>NSE research and paper trading</small></span>
        </Link>
        <button className="nav-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="nav-links">
          {open ? "Close" : "Menu"}
        </button>
      </div>
      <ul id="nav-links">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className={active(l.href) ? "on" : ""} aria-current={active(l.href) ? "page" : undefined}>{l.label}</Link>
          </li>
        ))}
      </ul>
      <button className="theme" onClick={toggle}>Switch to {theme === "dark" ? "light" : theme === "light" ? "dark" : "the other theme"}</button>
    </nav>
  );
}
