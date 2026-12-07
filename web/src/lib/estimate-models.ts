import { z } from "zod";
import { examDomains, examLevels } from "./exam-models.ts";
import type { ExamDomain, ExamLevel } from "./exam-models.ts";

export const estimateMarks = ["correct", "wrong", "unsure"] as const;
export type EstimateMark = (typeof estimateMarks)[number];
export type EstimateMarks = Record<string, EstimateMark>;

const estimateGroupSchema = z.object({
  label: z.string().min(1),
  title: z.string().min(1),
  start: z.number().int().min(1),
  // One character per question: the correct option (1-4), or "?" when the source gives no option number.
  answers: z.string().regex(/^[1-4?]+$/),
  hints: z.array(z.string()).optional(),
  // Question number -> the conflicting option reported elsewhere in the source ("" when only flagged as unsure).
  disputed: z.record(z.string().regex(/^\d+$/), z.string().regex(/^[1-4]?$/)).optional(),
}).superRefine((group, context) => {
  if (group.hints && group.hints.length !== group.answers.length) {
    context.addIssue({ code: "custom", message: `${group.label}: hints must match the number of answers` });
  }
  for (const number of Object.keys(group.disputed ?? {})) {
    const offset = Number(number) - group.start;
    if (offset < 0 || offset >= group.answers.length) {
      context.addIssue({ code: "custom", message: `${group.label}: disputed question ${number} is out of range` });
    }
  }
});

const estimateSectionSchema = z.object({
  id: z.string().min(1),
  domain: z.enum(examDomains),
  title: z.string().min(1),
  groups: z.array(estimateGroupSchema).min(1),
});

export const answerKeySourceSchema = z.object({
  id: z.string().min(1).max(60),
  level: z.enum(examLevels),
  session: z.string().regex(/^\d{4}-(?:07|12)$/),
  status: z.enum(["ready", "pending"]),
  updatedAt: z.iso.date(),
  source: z.object({ name: z.string().min(1), url: z.url() }),
  notice: z.string().min(1).optional(),
  sections: z.array(estimateSectionSchema),
}).superRefine((key, context) => {
  if (key.id !== `${key.level.toLowerCase()}-${key.session}`) {
    context.addIssue({ code: "custom", message: "id must be <level>-<session>" });
  }
  if (key.status === "ready" && key.sections.length === 0) {
    context.addIssue({ code: "custom", message: "a ready answer key needs at least one section" });
  }
  if (new Set(key.sections.map((section) => section.id)).size !== key.sections.length) {
    context.addIssue({ code: "custom", message: "section ids must be unique" });
  }
});
export type AnswerKeySource = z.infer<typeof answerKeySourceSchema>;

export interface AnswerKey extends AnswerKeySource {
  version: string;
  questionCount: number;
}

export interface AnswerKeySummary {
  id: string;
  level: ExamLevel;
  session: string;
  status: AnswerKeySource["status"];
  updatedAt: string;
  sourceName: string;
  notice?: string;
  questionCount: number;
  disputedCount: number;
}

export interface EstimateScoringBucket {
  id: string;
  label: string;
  labelZh: string;
  domains: ExamDomain[];
  max: number;
  passMin: number;
}

const threeBuckets: EstimateScoringBucket[] = [
  { id: "language", label: "言語知識（文字・語彙・文法）", labelZh: "语言知识（文字·词汇·语法）", domains: ["vocabulary", "grammar"], max: 60, passMin: 19 },
  { id: "reading", label: "読解", labelZh: "读解", domains: ["reading"], max: 60, passMin: 19 },
  { id: "listening", label: "聴解", labelZh: "听解", domains: ["listening"], max: 60, passMin: 19 },
];
const twoBuckets: EstimateScoringBucket[] = [
  { id: "lang-reading", label: "言語知識・読解", labelZh: "语言知识·读解", domains: ["vocabulary", "grammar", "reading"], max: 120, passMin: 38 },
  { id: "listening", label: "聴解", labelZh: "听解", domains: ["listening"], max: 60, passMin: 19 },
];

// Official JLPT scoring sections, pass marks and sectional minimums (in force since 2010).
export const estimateScoring: Record<ExamLevel, { passTotal: number; buckets: EstimateScoringBucket[] }> = {
  N1: { passTotal: 100, buckets: threeBuckets },
  N2: { passTotal: 90, buckets: threeBuckets },
  N3: { passTotal: 95, buckets: threeBuckets },
  N4: { passTotal: 90, buckets: twoBuckets },
  N5: { passTotal: 80, buckets: twoBuckets },
};

export interface EstimateQuestion {
  key: string;
  sectionId: string;
  domain: ExamDomain;
  groupIndex: number;
  number: number;
  /** Correct option (1-4), or null when the source gives no option number. */
  answer: number | null;
  hint: string;
  /** Present when the source is inconsistent: the other reported option, or "" if merely flagged. */
  disputed?: string;
  /** False when there is neither an option number nor a hint to check against. */
  verifiable: boolean;
}

export function flattenEstimateQuestions(key: Pick<AnswerKeySource, "sections">): EstimateQuestion[] {
  return key.sections.flatMap((section) =>
    section.groups.flatMap((group, groupIndex) =>
      [...group.answers].map((char, offset) => {
        const number = group.start + offset;
        const hint = group.hints?.[offset] ?? "";
        const answer = char === "?" ? null : Number(char);
        const disputed = group.disputed?.[String(number)];
        return {
          key: `${section.id}-${groupIndex + 1}-${number}`,
          sectionId: section.id,
          domain: section.domain,
          groupIndex,
          number,
          answer,
          hint,
          ...(disputed !== undefined ? { disputed } : {}),
          verifiable: answer !== null || hint !== "",
        };
      })));
}

export function defaultEstimateMark(question: EstimateQuestion): EstimateMark {
  return question.verifiable ? "correct" : "unsure";
}

export function summarizeAnswerKey(key: AnswerKey): AnswerKeySummary {
  return {
    id: key.id,
    level: key.level,
    session: key.session,
    status: key.status,
    updatedAt: key.updatedAt,
    sourceName: key.source.name,
    ...(key.notice ? { notice: key.notice } : {}),
    questionCount: key.questionCount,
    disputedCount: flattenEstimateQuestions(key).filter((q) => q.disputed !== undefined).length,
  };
}

export function formatEstimateSession(session: string) {
  const [year, month] = session.split("-");
  return `${year}年${Number(month)}月`;
}

export type EstimateVerdict = "passed" | "borderline" | "failed";

export interface EstimateTally {
  correct: number;
  wrong: number;
  unsure: number;
  total: number;
}

export interface EstimateRange {
  low: number;
  mid: number;
  high: number;
}

export interface EstimateResult extends EstimateTally {
  percent: number;
  domainStats: Record<ExamDomain, EstimateTally>;
  groups: (EstimateTally & { sectionId: string; domain: ExamDomain; groupIndex: number; label: string; title: string })[];
  buckets: (EstimateRange & {
    id: string; label: string; labelZh: string; max: number; passMin: number; verdict: EstimateVerdict;
  })[];
  score: EstimateRange;
  totalMax: number;
  passTotal: number;
  verdict: EstimateVerdict;
  /** The verdict sits within the margin where official scaling could plausibly flip it. */
  nearLine: boolean;
}

const emptyTally = (): EstimateTally => ({ correct: 0, wrong: 0, unsure: 0, total: 0 });

function add(tally: EstimateTally, mark: EstimateMark) {
  tally[mark] += 1;
  tally.total += 1;
}

const TOTAL_MARGIN = 8;
const BUCKET_MARGIN = 4;

/**
 * Self-reported estimate. Each official scoring section is scaled by its share of correct answers;
 * "unsure" questions count as wrong for the low bound, right for the high bound and half for the midpoint.
 * The real JLPT uses IRT scaled scores, so this is a reference figure only.
 */
export function computeEstimate(key: Pick<AnswerKeySource, "level" | "sections">, marks: Partial<EstimateMarks>): EstimateResult {
  const questions = flattenEstimateQuestions(key);
  if (questions.length === 0) throw new Error("本场考试的答案尚未发布，暂时无法估分。");
  const domainStats: Record<ExamDomain, EstimateTally> = {
    vocabulary: emptyTally(), grammar: emptyTally(), reading: emptyTally(), listening: emptyTally(),
  };
  const groups = key.sections.flatMap((section) =>
    section.groups.map((group, groupIndex) => ({
      sectionId: section.id, domain: section.domain, groupIndex, label: group.label, title: group.title, ...emptyTally(),
    })));
  const groupAt = new Map(groups.map((group) => [`${group.sectionId}-${group.groupIndex}`, group]));
  const all = emptyTally();
  for (const question of questions) {
    const mark = marks[question.key] ?? defaultEstimateMark(question);
    add(all, mark);
    add(domainStats[question.domain], mark);
    add(groupAt.get(`${question.sectionId}-${question.groupIndex}`)!, mark);
  }

  const scoring = estimateScoring[key.level];
  const buckets = scoring.buckets.map((bucket) => {
    const tally = bucket.domains.reduce((sum, domain) => ({
      correct: sum.correct + domainStats[domain].correct,
      unsure: sum.unsure + domainStats[domain].unsure,
      total: sum.total + domainStats[domain].total,
    }), { correct: 0, unsure: 0, total: 0 });
    const scale = (value: number) => (tally.total > 0 ? Math.round((value / tally.total) * bucket.max) : 0);
    const low = scale(tally.correct);
    const high = scale(tally.correct + tally.unsure);
    const mid = scale(tally.correct + tally.unsure / 2);
    const verdict: EstimateVerdict = low >= bucket.passMin ? "passed" : high >= bucket.passMin ? "borderline" : "failed";
    return { id: bucket.id, label: bucket.label, labelZh: bucket.labelZh, max: bucket.max, passMin: bucket.passMin, low, mid, high, verdict };
  });
  const sum = (pick: (bucket: EstimateRange) => number) => buckets.reduce((total, bucket) => total + pick(bucket), 0);
  const score = { low: sum((b) => b.low), mid: sum((b) => b.mid), high: sum((b) => b.high) };
  const passesAt = (pick: (bucket: EstimateRange) => number) =>
    sum(pick) >= scoring.passTotal && buckets.every((bucket) => pick(bucket) >= bucket.passMin);
  const verdict: EstimateVerdict = passesAt((b) => b.low) ? "passed" : passesAt((b) => b.high) ? "borderline" : "failed";
  const nearLine = verdict === "passed"
    ? score.low - scoring.passTotal < TOTAL_MARGIN || buckets.some((b) => b.low - b.passMin < BUCKET_MARGIN)
    : verdict === "failed"
      ? scoring.passTotal - score.high <= TOTAL_MARGIN && buckets.every((b) => b.passMin - b.high <= BUCKET_MARGIN)
      : false;

  return {
    ...all,
    percent: Math.round((all.correct / all.total) * 100),
    domainStats,
    groups,
    buckets,
    score,
    totalMax: scoring.buckets.reduce((total, bucket) => total + bucket.max, 0),
    passTotal: scoring.passTotal,
    verdict,
    nearLine,
  };
}

// Marks used to live under their own localStorage key (one per answer-key version) before they joined the progress store.
export const legacyEstimateStoragePrefix = "tako-jp:estimate:";

export const estimateRecordInputSchema = z.object({
  keyId: z.string().min(1).max(60),
  version: z.string().min(1).max(100),
  marks: z.record(z.string().min(1).max(60), z.enum(estimateMarks))
    .refine((marks) => Object.keys(marks).length <= 300, "对错标记数量超出范围。"),
  updatedAt: z.iso.datetime(),
});
export type EstimateRecordInput = z.infer<typeof estimateRecordInputSchema>;

const rangeSchema = z.object({
  low: z.number().int().min(0).max(180),
  mid: z.number().int().min(0).max(180),
  high: z.number().int().min(0).max(180),
});
export const estimateRecordSchema = estimateRecordInputSchema.extend({
  level: z.enum(examLevels),
  session: z.string(),
  total: z.number().int().positive(),
  correct: z.number().int().min(0),
  wrong: z.number().int().min(0),
  unsure: z.number().int().min(0),
  score: rangeSchema,
  totalMax: z.number().int().positive(),
  passTotal: z.number().int().positive(),
  verdict: z.enum(["passed", "borderline", "failed"]),
});
export type EstimateRecord = z.infer<typeof estimateRecordSchema>;

/**
 * One saved self-scoring per answer key. Marks are re-checked against the current answer key and the
 * summary is recomputed, so a record written against an older revision of the key stays usable.
 */
export function buildEstimateRecord(
  key: Pick<AnswerKey, "id" | "version" | "level" | "session" | "sections">,
  input: EstimateRecordInput,
): EstimateRecord {
  if (input.keyId !== key.id) throw new Error("估分记录与答案场次不匹配。");
  const questions = flattenEstimateQuestions(key);
  const parsed = parseEstimateMarks(input.marks, key);
  const marks: EstimateMarks = {};
  for (const question of questions) {
    const mark = parsed[question.key];
    if (mark && mark !== defaultEstimateMark(question)) marks[question.key] = mark;
  }
  const result = computeEstimate(key, marks);
  return {
    keyId: key.id,
    version: key.version,
    marks,
    updatedAt: input.updatedAt,
    level: key.level,
    session: key.session,
    total: result.total,
    correct: result.correct,
    wrong: result.wrong,
    unsure: result.unsure,
    score: result.score,
    totalMax: result.totalMax,
    passTotal: result.passTotal,
    verdict: result.verdict,
  };
}

/** Latest write wins per answer key. */
export function mergeEstimateRecords(a: EstimateRecord[], b: EstimateRecord[]): EstimateRecord[] {
  const records = new Map(a.map((record) => [record.keyId, record]));
  for (const record of b) {
    const previous = records.get(record.keyId);
    if (!previous || record.updatedAt > previous.updatedAt) records.set(record.keyId, record);
  }
  return [...records.values()].sort((x, y) => y.updatedAt.localeCompare(x.updatedAt));
}

/** Keeps only marks that still belong to the answer key, so stale or tampered storage cannot skew a result. */
export function parseEstimateMarks(raw: unknown, key: Pick<AnswerKeySource, "sections">): EstimateMarks {
  if (!raw || typeof raw !== "object") return {};
  const valid = new Set(flattenEstimateQuestions(key).map((question) => question.key));
  const marks: EstimateMarks = {};
  for (const [questionKey, value] of Object.entries(raw as Record<string, unknown>)) {
    if (valid.has(questionKey) && (estimateMarks as readonly unknown[]).includes(value)) {
      marks[questionKey] = value as EstimateMark;
    }
  }
  return marks;
}
