import { PageHead } from "@/components/bits";
import JournalList from "@/components/JournalList";
import { journal } from "@/lib/data";

export const metadata = { title: "Research journal" };

export default function Page() {
  const notes = journal();
  return (
    <>
      <PageHead title="Research journal"
        lead="The notes each research day wrote: what it tried, how it did, and what it learned. The oldest, from September and October 2026, are the first single-stock research." />
      <JournalList notes={notes} />
    </>
  );
}
