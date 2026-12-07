import { notFound } from "next/navigation";
import { EstimateRunner } from "@/components/estimate-runner";
import { getAnswerKey } from "@/lib/estimates";
import { formatEstimateSession } from "@/lib/estimate-models";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const key = getAnswerKey(id);
  if (!key) return { title: "考后估分" };
  return { title: `${key.level} ${formatEstimateSession(key.session)} 考后估分` };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const key = getAnswerKey(id);
  if (!key || key.status !== "ready") notFound();
  return <EstimateRunner answerKey={key} />;
}
