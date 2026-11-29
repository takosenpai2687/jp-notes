import { z } from "zod";
import { examModes, flattenExamQuestions } from "./exam-models.ts";
import type { ExamMode, ExamPaper } from "./exam-models.ts";

export const examDraftSchema = z.object({
  id: z.uuid(),
  examId: z.string().min(1).max(60),
  version: z.string().min(1).max(100),
  mode: z.enum(examModes),
  timed: z.boolean().default(false),
  sectionIds: z.array(z.string().min(1).max(40)).min(1).max(10),
  sectionIndex: z.number().int().min(0),
  questionKey: z.string().min(1).max(40),
  answers: z.record(z.string().min(1).max(40), z.number().int().min(0).max(3).nullable()),
  flagged: z.array(z.string().min(1).max(40)).default([]),
  memos: z.record(z.string().min(1).max(40), z.string().max(4000)).default({}),
  starPlacements: z.record(z.string().min(1).max(40), z.array(z.number().int().min(0).max(3).nullable()).length(4)).default({}),
  remainingSecondsBySection: z.record(z.string().min(1).max(40), z.number().int().min(0).max(86_400)).default({}),
  elapsedSecondsBySection: z.record(z.string().min(1).max(40), z.number().int().min(0).max(86_400)).default({}),
  sectionBreakPending: z.boolean().default(false),
  audioPausedCount: z.number().int().min(0).default(0),
  startedAt: z.number().int().positive(),
  savedAt: z.number().int().positive(),
});

export type ExamDraft = z.infer<typeof examDraftSchema>;

export function examDraftStorageKey(scope: string, examId: string) {
  return `tako-jp:exam-draft:${scope}:${examId}`;
}

export function createFreshExamDraft(
  paper: ExamPaper,
  mode: ExamMode,
  sectionIds: string[],
  timed = false,
): ExamDraft {
  const validSections = paper.sections.filter((s) => sectionIds.includes(s.id));
  const chosenSections = validSections.length > 0 ? validSections : paper.sections;
  const chosenIds = chosenSections.map((s) => s.id);
  const flat = flattenExamQuestions(paper, chosenIds);
  const remainingSecondsBySection: Record<string, number> = {};
  const elapsedSecondsBySection: Record<string, number> = {};
  for (const s of chosenSections) {
    remainingSecondsBySection[s.id] = s.durationMinutes * 60;
    elapsedSecondsBySection[s.id] = 0;
  }
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    examId: paper.id,
    version: paper.version,
    mode,
    timed,
    sectionIds: chosenIds,
    sectionIndex: 0,
    questionKey: flat[0]?.question.key ?? "",
    answers: {},
    flagged: [],
    memos: {},
    starPlacements: {},
    remainingSecondsBySection,
    elapsedSecondsBySection,
    sectionBreakPending: false,
    audioPausedCount: 0,
    startedAt: now,
    savedAt: now,
  };
}

export function parseExamDraft(raw: string, paper: ExamPaper): ExamDraft | null {
  try {
    const parsed = examDraftSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    const draft = parsed.data;
    if (draft.examId !== paper.id || draft.version !== paper.version) return null;
    const sectionSet = new Set(paper.sections.map((s) => s.id));
    if (draft.sectionIds.some((id) => !sectionSet.has(id))) return null;
    const flat = flattenExamQuestions(paper, draft.sectionIds);
    const keySet = new Set(flat.map((item) => item.question.key));
    if (!keySet.has(draft.questionKey)) {
      draft.questionKey = flat[0]?.question.key ?? "";
    }
    draft.sectionIndex = Math.min(draft.sectionIds.length - 1, Math.max(0, draft.sectionIndex));
    return draft;
  } catch {
    return null;
  }
}

export function readStoredExamDraftSummary(scope: string, examId: string, version: string): {
  mode: ExamMode;
  timed: boolean;
  sectionIds: string[];
  sectionIndex: number;
  answered: number;
  savedAt: number;
  remainingSeconds: number;
  elapsedSeconds: number;
} | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(examDraftStorageKey(scope, examId));
    if (!raw) return null;
    const parsed = examDraftSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    const d = parsed.data;
    if (d.examId !== examId || d.version !== version) return null;
    const activeSectionId = d.sectionIds[Math.min(d.sectionIndex, d.sectionIds.length - 1)];
    const answered = Object.values(d.answers).filter((v) => v !== null).length;
    return {
      mode: d.mode,
      timed: d.timed,
      sectionIds: d.sectionIds,
      sectionIndex: d.sectionIndex,
      answered,
      savedAt: d.savedAt,
      remainingSeconds: d.remainingSecondsBySection[activeSectionId] ?? 0,
      elapsedSeconds: d.elapsedSecondsBySection[activeSectionId] ?? 0,
    };
  } catch {
    return null;
  }
}
