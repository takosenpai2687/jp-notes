import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ExamRunner } from "@/components/exam-runner";
import { getExamPaper } from "@/lib/exams";
import { resolveCnCdnBaseUrlForHeaders, resolveExamAudioBaseUrlForHeaders } from "@/lib/exam-models";
import type { ExamMode } from "@/lib/exam-models";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string; sections?: string; fresh?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const paper = getExamPaper(id);
  if (!paper) notFound();
  const mode: ExamMode = query.mode === "practice" ? "practice" : "mock";
  const requestedSections = query.sections
    ? query.sections.split(",").map((s) => s.trim()).filter(Boolean)
    : paper.sections.map((s) => s.id);
  const forceFresh = query.fresh === "1";
  const reqHeaders = await headers();
  const cnCdnBaseUrl = resolveCnCdnBaseUrlForHeaders(reqHeaders);
  const audioBaseUrl = resolveExamAudioBaseUrlForHeaders(reqHeaders);
  return (
    <ExamRunner
      paper={cnCdnBaseUrl ? undefined : paper}
      examMeta={{ id: paper.id, title: paper.title, version: paper.version }}
      initialMode={mode}
      initialSections={requestedSections}
      forceFresh={forceFresh}
      audioBaseUrl={audioBaseUrl}
    />
  );
}
