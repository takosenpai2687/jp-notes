import { ExamHub } from "@/components/exam-hub";
import { getExamSummaries } from "@/lib/exams";
import { isLevel } from "@/lib/models";
import type { Level } from "@/lib/models";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ level?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawLevel = Array.isArray(params.level) ? params.level[0] : params.level;
  const level: Level = rawLevel && isLevel(rawLevel) ? rawLevel : "N5";
  const exams = getExamSummaries();
  return <ExamHub level={level} exams={exams} />;
}
