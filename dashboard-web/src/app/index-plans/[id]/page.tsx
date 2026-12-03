import { notFound } from "next/navigation";
import ResearchDetail from "@/components/ResearchDetail";
import { researchFor } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return researchFor("index").map((r) => ({ id: r.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: researchFor("index").find((r) => r.id === id)?.title ?? "Index plans" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = researchFor("index").find((x) => x.id === id);
  if (!r) notFound();
  return <ResearchDetail r={r} />;
}
