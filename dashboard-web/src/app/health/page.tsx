import { PageHead } from "@/components/bits";
import Health from "@/components/Health";

export const metadata = { title: "System health" };

export default function Page() {
  return (
    <>
      <PageHead title="System health"
        lead="Every automatic job that runs the research and the paper accounts, and whether its recent runs worked. Everything runs on GitHub with your computer off." />
      <Health />
    </>
  );
}
