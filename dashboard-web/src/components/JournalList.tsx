"use client";

import { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { JournalNote } from "@/lib/types";
import { TRACK_NAMES, day } from "@/lib/format";

const TRACKS = ["all", "index", "options", "stocks", "single-stock"] as const;

export default function JournalList({ notes }: { notes: JournalNote[] }) {
  const [track, setTrack] = useState<(typeof TRACKS)[number]>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(notes[0]?.id ?? null);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => (track === "all" || n.track === track) && (!q || n.body.toLowerCase().includes(q)));
  }, [notes, track, query]);

  return (
    <div className="journal">
      <div className="toolbar">
        <input className="search" type="search" placeholder="Search every note…" value={query}
               onChange={(e) => setQuery(e.target.value)} aria-label="Search the notes" />
        <div className="chips" role="group" aria-label="Research">
          {TRACKS.map((t) => (
            <button key={t} className={`chip ${track === t ? "on" : ""}`} aria-pressed={track === t} onClick={() => setTrack(t)}>
              {t === "all" ? "All" : TRACK_NAMES[t]}
              <span className="chip-count">{t === "all" ? notes.length : notes.filter((n) => n.track === t).length}</span>
            </button>
          ))}
        </div>
      </div>
      <ul className="notes">
        {shown.map((n) => (
          <li key={n.id} className={open === n.id ? "open" : ""}>
            <button className="note-head" onClick={() => setOpen(open === n.id ? null : n.id)} aria-expanded={open === n.id}>
              <span className="feed-day">{day(n.day)}</span>
              <span>{TRACK_NAMES[n.track]}</span>
              <span className="muted small">{(n.body.match(/^## /gm) ?? []).length} version(s)</span>
            </button>
            {open === n.id ? (
              <div className="note-body markdown">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{n.body}</ReactMarkdown>
              </div>
            ) : null}
          </li>
        ))}
        {!shown.length ? <li className="empty">No note matches. Clear the search or pick another research.</li> : null}
      </ul>
    </div>
  );
}
