import { notFound } from "next/navigation";
import ResearchDetail from "@/components/ResearchDetail";
import { researchFor } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return researchFor("stocks").map((r) => ({ id: r.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: researchFor("stocks").find((r) => r.id === id)?.title ?? "Stock momentum" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = researchFor("stocks").find((x) => x.id === id);
  if (!r) notFound();
  return <ResearchDetail r={r} />;
}
