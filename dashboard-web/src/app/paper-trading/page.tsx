import { PageHead } from "@/components/bits";
import PaperTable from "@/components/PaperTable";
import { load } from "@/lib/data";
import { pct } from "@/lib/format";

export const metadata = { title: "Paper trading" };

export default function Page() {
  const books = load().paper;
  const running = books.filter((b) => b.running);
  const ahead = running.filter((b) => (b.leadPts ?? -1) >= 0);
  const best = [...running].sort((a, b) => (b.sincePct ?? -99) - (a.sincePct ?? -99))[0];
  return (
    <>
      <PageHead title="Paper trading"
        lead="Every strategy worth testing trades forward here with pretend money, on real NSE prices checked against NSE's own closing files every evening. Nothing in a paper account can be edited after the fact: each is replayed from its start day every night.">
        <ul className="facts">
          <li><b>{running.length}</b> trading now</li>
          <li><b>{books.length - running.length}</b> waiting for their first trade</li>
          <li><b>{ahead.length}</b> of {running.length} ahead of the index</li>
          {best ? <li>Best so far: <b>{pct(best.sincePct)}</b> ({best.title})</li> : null}
        </ul>
      </PageHead>
      <PaperTable books={books} />
    </>
  );
}
