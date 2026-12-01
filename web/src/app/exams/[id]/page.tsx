import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ExamRunner } from "@/components/exam-runner";
import { getExamPaper } from "@/lib/exams";
import { resolveCdnBaseUrlForHeaders, resolveExamAudioBaseUrlForHeaders } from "@/lib/exam-models";
import type { ExamMode } from "@/lib/exam-models";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const paper = getExamPaper(id);
  if (!paper) return { title: "真题远征" };
  return { title: paper.title };
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string; sections?: string; fresh?: string; timed?: string; attempt?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const paper = getExamPaper(id);
  if (!paper) notFound();
  const mode: ExamMode = query.mode === "practice" ? "practice" : "mock";
  const initialTimed = query.timed === "1";
  const initialAttemptId = typeof query.attempt === "string" && query.attempt.trim() ? query.attempt.trim() : undefined;
  const requestedSections = query.sections
    ? query.sections.split(",").map((s) => s.trim()).filter(Boolean)
    : paper.sections.map((s) => s.id);
  const forceFresh = query.fresh === "1";
  const reqHeaders = await headers();
  const cdnBaseUrl = resolveCdnBaseUrlForHeaders(reqHeaders);
  const audioBaseUrl = resolveExamAudioBaseUrlForHeaders(reqHeaders);
  return (
    <ExamRunner
      paper={cdnBaseUrl ? undefined : paper}
      examMeta={{ id: paper.id, title: paper.title, version: paper.version }}
      initialMode={mode}
      initialTimed={initialTimed}
      initialAttemptId={initialAttemptId}
      initialSections={requestedSections}
      forceFresh={forceFresh}
      audioBaseUrl={audioBaseUrl}
    />
  );
}
