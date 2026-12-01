import { z } from "zod";

export const examLevels = ["N5", "N4", "N3", "N2", "N1"] as const;
export type ExamLevel = (typeof examLevels)[number];

export const examDomains = ["vocabulary", "grammar", "reading", "listening"] as const;
export type ExamDomain = (typeof examDomains)[number];

export const examDomainLabels: Record<ExamDomain, string> = {
  vocabulary: "文字・語彙",
  grammar: "文法",
  reading: "読解",
  listening: "聴解",
};

export const examQuestionKinds = [
  "underline-choice",
  "blank-choice",
  "usage-choice",
  "star-ordering",
  "cloze-passage",
  "reading-comprehension",
  "listening-choice",
] as const;
export type ExamQuestionKind = (typeof examQuestionKinds)[number];

export const listeningVisualModes = [
  "four-panel-image",
  "labeled-diagram",
  "text-options",
  "arrow-scene",
  "audio-only",
] as const;
export type ListeningVisualMode = (typeof listeningVisualModes)[number];

export const examModes = ["mock", "practice"] as const;
export type ExamMode = (typeof examModes)[number];

export const listeningScriptSchema = z.object({
  intro: z.string().optional(),
  lines: z.array(z.object({
    speaker: z.enum(["M", "F"]).optional(),
    text: z.string().min(1),
  })),
  question: z.string().optional(),
});
export type ListeningScript = z.infer<typeof listeningScriptSchema>;

export const examPassageSchema = z.object({
  title: z.string().optional(),
  author: z.string().optional(),
  lead: z.string().optional(),
  style: z.enum(["essay", "notice", "memo", "poster", "dual"]).optional().default("essay"),
  writingMode: z.enum(["horizontal", "vertical"]).optional().default("horizontal"),
  paragraphs: z.array(z.string()).optional(),
  image: z.string().optional(),
  imageAlt: z.string().optional(),
  footnotes: z.array(z.object({
    id: z.number().int().positive(),
    term: z.string().min(1),
    definition: z.string().min(1),
  })).optional(),
  source: z.string().optional(),
  subPassages: z.array(z.object({
    label: z.string().min(1),
    paragraphs: z.array(z.string()).min(1),
    source: z.string().optional(),
  })).optional(),
});
export type ExamPassage = z.infer<typeof examPassageSchema>;

export const examQuestionSchema = z.object({
  key: z.string().min(1).max(40),
  number: z.string().min(1).max(20),
  context: z.string().optional(),
  stem: z.string().default(""),
  dialogue: z.array(z.object({
    speaker: z.string(),
    text: z.string(),
  })).optional(),
  starIndex: z.number().int().min(0).max(3).optional(),
  visualMode: z.enum(listeningVisualModes).optional(),
  image: z.string().optional(),
  imageAlt: z.string().optional(),
  options: z.array(z.string().min(1)).min(3).max(4),
  answer: z.number().int().min(0).max(3),
  cueStart: z.number().min(0).optional(),
  cueEnd: z.number().min(0).optional(),
  script: listeningScriptSchema.optional(),
  explain: z.string().optional(),
  translation: z.string().optional(),
}).refine((q) => q.answer < q.options.length, {
  message: "Question answer index must be within options length.",
});
export type ExamQuestion = z.infer<typeof examQuestionSchema>;

export const examUnitSchema = z.object({
  id: z.string().min(1),
  passage: examPassageSchema.optional(),
  questions: z.array(examQuestionSchema).min(1),
});
export type ExamUnit = z.infer<typeof examUnitSchema>;

export const examExampleSchema = z.object({
  label: z.string().optional(),
  stem: z.string().optional(),
  dialogue: z.array(z.object({ speaker: z.string(), text: z.string() })).optional(),
  starIndex: z.number().int().min(0).max(3).optional(),
  starOrder: z.array(z.number().int().min(0).max(3)).length(4).optional(),
  visualMode: z.enum(listeningVisualModes).optional(),
  image: z.string().optional(),
  options: z.array(z.string()).optional(),
  answer: z.number().int().min(0).max(3),
  script: listeningScriptSchema.optional(),
});
export type ExamExample = z.infer<typeof examExampleSchema>;

export const examGroupSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  titleZh: z.string().min(1),
  domain: z.enum(examDomains),
  kind: z.enum(examQuestionKinds),
  instruction: z.string().min(1),
  audioFile: z.string().optional(),
  audioDurationSeconds: z.number().int().positive().optional(),
  example: examExampleSchema.optional(),
  units: z.array(examUnitSchema).min(1),
});
export type ExamGroup = z.infer<typeof examGroupSchema>;

export const examSectionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  titleZh: z.string().min(1),
  durationMinutes: z.number().int().positive(),
  isListening: z.boolean().optional().default(false),
  groups: z.array(examGroupSchema).min(1),
});
export type ExamSection = z.infer<typeof examSectionSchema>;

export const examScoringBucketSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  labelZh: z.string().min(1),
  domains: z.array(z.enum(examDomains)).min(1),
  max: z.number().int().positive(),
  passMin: z.number().int().positive(),
});
export type ExamScoringBucket = z.infer<typeof examScoringBucketSchema>;

export const examPaperSourceSchema = z.object({
  id: z.string().min(1).max(60),
  level: z.enum(examLevels),
  year: z.number().int().min(2010).max(2030),
  session: z.string().regex(/^\d{4}(?:-\d{2})?$/).optional(),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  status: z.enum(["verified", "draft"]).default("verified"),
  scoring: z.object({
    totalMax: z.number().int().positive().default(180),
    passTotal: z.number().int().positive(),
    buckets: z.array(examScoringBucketSchema).min(1),
  }),
  sections: z.array(examSectionSchema).min(1),
});
export type ExamPaperSource = z.infer<typeof examPaperSourceSchema>;

export interface ExamPaper extends ExamPaperSource {
  version: string;
  questionCount: number;
  totalMinutes: number;
}

export interface ExamSummary {
  id: string;
  level: ExamLevel;
  year: number;
  title: string;
  subtitle: string;
  version: string;
  questionCount: number;
  totalMinutes: number;
  passTotal: number;
  scoringBuckets: {
    id: string;
    label: string;
    labelZh: string;
    max: number;
    passMin: number;
  }[];
  sections: {
    id: string;
    title: string;
    titleZh: string;
    durationMinutes: number;
    isListening: boolean;
    questionCount: number;
    domains: ExamDomain[];
  }[];
}

export const examAttemptInputSchema = z.object({
  id: z.uuid(),
  examId: z.string().min(1).max(60),
  version: z.string().min(1).max(100),
  mode: z.enum(examModes),
  sectionIds: z.array(z.string().min(1).max(40)).min(1).max(10),
  answers: z.record(z.string().min(1).max(40), z.number().int().min(0).max(3).nullable()),
  sectionDurations: z.record(z.string().min(1).max(40), z.number().int().min(0).max(86_400)).default({}),
  durationSeconds: z.number().int().min(0).max(86_400),
  completedAt: z.iso.datetime(),
});
export type ExamAttemptInput = z.infer<typeof examAttemptInputSchema>;

const domainStatSchema = z.object({
  correct: z.number().int().min(0),
  total: z.number().int().min(0),
});

export const examEstimatedScoreSchema = z.object({
  total: z.number().int().min(0).max(180),
  passTotal: z.number().int().positive(),
  passed: z.boolean(),
  buckets: z.array(z.object({
    id: z.string(),
    label: z.string(),
    labelZh: z.string(),
    score: z.number().int().min(0),
    max: z.number().int().positive(),
    passMin: z.number().int().positive(),
    passed: z.boolean(),
  })),
});
export type ExamEstimatedScore = z.infer<typeof examEstimatedScoreSchema>;

export const examAttemptSchema = examAttemptInputSchema.extend({
  level: z.enum(examLevels),
  year: z.number().int(),
  title: z.string(),
  total: z.number().int().positive(),
  correct: z.number().int().min(0),
  answered: z.number().int().min(0),
  percent: z.number().int().min(0).max(100),
  domainStats: z.object({
    vocabulary: domainStatSchema,
    grammar: domainStatSchema,
    reading: domainStatSchema,
    listening: domainStatSchema,
  }),
  estimatedScore: examEstimatedScoreSchema.optional(),
});
export type ExamAttempt = z.infer<typeof examAttemptSchema>;

export interface FlatExamQuestion {
  sectionId: string;
  sectionTitle: string;
  sectionTitleZh: string;
  groupId: string;
  groupLabel: string;
  groupTitleZh: string;
  domain: ExamDomain;
  kind: ExamQuestionKind;
  unitId: string;
  question: ExamQuestion;
  globalIndex: number;
}

export function flattenExamQuestions(paper: ExamPaperSource, sectionIds?: string[]): FlatExamQuestion[] {
  const allowed = sectionIds ? new Set(sectionIds) : null;
  const items: FlatExamQuestion[] = [];
  for (const section of paper.sections) {
    if (allowed && !allowed.has(section.id)) continue;
    for (const group of section.groups) {
      for (const unit of group.units) {
        for (const question of unit.questions) {
          items.push({
            sectionId: section.id,
            sectionTitle: section.title,
            sectionTitleZh: section.titleZh,
            groupId: group.id,
            groupLabel: group.label,
            groupTitleZh: group.titleZh,
            domain: group.domain,
            kind: group.kind,
            unitId: unit.id,
            question,
            globalIndex: items.length,
          });
        }
      }
    }
  }
  return items;
}

export function summarizeExamPaper(paper: ExamPaper): ExamSummary {
  return {
    id: paper.id,
    level: paper.level,
    year: paper.year,
    title: paper.title,
    subtitle: paper.subtitle,
    version: paper.version,
    questionCount: paper.questionCount,
    totalMinutes: paper.totalMinutes,
    passTotal: paper.scoring.passTotal,
    scoringBuckets: paper.scoring.buckets.map(({ id, label, labelZh, max, passMin }) => ({
      id, label, labelZh, max, passMin,
    })),
    sections: paper.sections.map((section) => {
      const domains = [...new Set(section.groups.map((g) => g.domain))];
      const questionCount = section.groups.reduce(
        (sum, group) => sum + group.units.reduce((uSum, unit) => uSum + unit.questions.length, 0),
        0,
      );
      return {
        id: section.id,
        title: section.title,
        titleZh: section.titleZh,
        durationMinutes: section.durationMinutes,
        isListening: !!section.isListening,
        questionCount,
        domains,
      };
    }),
  };
}

export function gradeExam(paper: ExamPaper, input: ExamAttemptInput): ExamAttempt {
  if (input.examId !== paper.id || input.version !== paper.version) {
    throw new Error("真题内容已更新，请刷新页面后重新开始。旧记录仍安全保留。");
  }
  const paperSectionIds = new Set(paper.sections.map((s) => s.id));
  const uniqueSections = [...new Set(input.sectionIds)];
  if (uniqueSections.length !== input.sectionIds.length || uniqueSections.some((id) => !paperSectionIds.has(id))) {
    throw new Error("所选考试科目段与试卷结构不匹配。");
  }
  const flat = flattenExamQuestions(paper, uniqueSections);
  if (flat.length === 0) {
    throw new Error("本次考试没有可评分的题目。");
  }
  const validKeys = new Set(flat.map((item) => item.question.key));
  const normalizedAnswers: Record<string, number | null> = {};
  const domainStats: Record<ExamDomain, { correct: number; total: number }> = {
    vocabulary: { correct: 0, total: 0 },
    grammar: { correct: 0, total: 0 },
    reading: { correct: 0, total: 0 },
    listening: { correct: 0, total: 0 },
  };
  let correct = 0;
  let answered = 0;
  for (const [key, value] of Object.entries(input.answers)) {
    if (!validKeys.has(key)) continue;
    normalizedAnswers[key] = value;
  }
  for (const item of flat) {
    const selected = normalizedAnswers[item.question.key] ?? null;
    if (selected !== null && selected >= item.question.options.length) {
      throw new Error(`题目 ${item.question.key} 的选项序号超出范围。`);
    }
    normalizedAnswers[item.question.key] = selected;
    domainStats[item.domain].total += 1;
    if (selected !== null) {
      answered += 1;
      if (selected === item.question.answer) {
        correct += 1;
        domainStats[item.domain].correct += 1;
      }
    }
  }
  const isFullPaper = uniqueSections.length === paper.sections.length;
  let estimatedScore: ExamEstimatedScore | undefined;
  if (isFullPaper) {
    const buckets = paper.scoring.buckets.map((bucket) => {
      const bucketCorrect = bucket.domains.reduce((sum, d) => sum + domainStats[d].correct, 0);
      const bucketTotal = bucket.domains.reduce((sum, d) => sum + domainStats[d].total, 0);
      const score = bucketTotal > 0 ? Math.round((bucketCorrect / bucketTotal) * bucket.max) : 0;
      return {
        id: bucket.id,
        label: bucket.label,
        labelZh: bucket.labelZh,
        score,
        max: bucket.max,
        passMin: bucket.passMin,
        passed: score >= bucket.passMin,
      };
    });
    const totalScore = buckets.reduce((sum, b) => sum + b.score, 0);
    const passed = totalScore >= paper.scoring.passTotal && buckets.every((b) => b.passed);
    estimatedScore = {
      total: totalScore,
      passTotal: paper.scoring.passTotal,
      passed,
      buckets,
    };
  }
  return {
    ...input,
    answers: normalizedAnswers,
    level: paper.level,
    year: paper.year,
    title: paper.title,
    total: flat.length,
    correct,
    answered,
    percent: Math.round((correct / flat.length) * 100),
    domainStats,
    ...(estimatedScore ? { estimatedScore } : {}),
  };
}

export function examStats(attempts: ExamAttempt[], examId: string) {
  const matches = attempts.filter((a) => a.examId === examId);
  const fullMatches = matches.filter((a) => !!a.estimatedScore);
  return {
    count: matches.length,
    latest: matches.reduce<ExamAttempt | undefined>(
      (best, item) => (!best || item.completedAt > best.completedAt ? item : best),
      undefined,
    ),
    best: matches.reduce<ExamAttempt | undefined>(
      (best, item) => (!best || item.percent > best.percent ? item : best),
      undefined,
    ),
    bestPassed: fullMatches.some((item) => item.estimatedScore?.passed),
    bestEstimatedTotal: fullMatches.reduce<number | undefined>(
      (best, item) => {
        const score = item.estimatedScore?.total;
        if (score === undefined) return best;
        return best === undefined || score > best ? score : best;
      },
      undefined,
    ),
  };
}

/**
 * Decode the visitor's 2-letter ISO country code from Netlify's `x-nf-geo` header
 * (Base64-encoded JSON, or plain JSON in local testing) with fallback to `x-country`.
 */
export function parseNetlifyGeoCountry(
  headers: { get(name: string): string | null },
): string | undefined {
  const rawGeo = headers.get("x-nf-geo")?.trim();
  if (rawGeo) {
    const candidates: string[] = [];
    if (rawGeo.startsWith("{")) {
      candidates.push(rawGeo);
    } else {
      try {
        const decoded = typeof Buffer !== "undefined"
          ? Buffer.from(rawGeo, "base64").toString("utf8")
          : atob(rawGeo);
        candidates.push(decoded);
      } catch {
        // ignore invalid base64
      }
    }
    for (const candidate of candidates) {
      try {
        const parsed = JSON.parse(candidate) as { country?: { code?: unknown } };
        const code = parsed?.country?.code;
        if (typeof code === "string" && /^[a-z]{2}$/i.test(code.trim())) {
          return code.trim().toUpperCase();
        }
      } catch {
        // ignore invalid json
      }
    }
  }

  const directCountry = (headers.get("x-country") ?? headers.get("cf-ipcountry"))?.trim();
  if (directCountry && /^[a-z]{2}$/i.test(directCountry)) {
    return directCountry.toUpperCase();
  }
  return undefined;
}

function normalizeAudioBase(raw?: string): string | undefined {
  const trimmed = raw?.trim().replace(/\/+$/, "");
  if (!trimmed) return undefined;
  if (/^(https?:\/\/|\/)/i.test(trimmed)) return trimmed;
  return undefined;
}

/**
 * Resolve the region-matched static CDN root URL based on Netlify's `x-nf-geo` header:
 * - Mainland China (`CN`) -> `CN_CDN_BASE_URL` (Aliyun OSS/CDN), falling back to `OVERSEAS_CDN_BASE_URL` if unset
 * - Outside Mainland China -> `OVERSEAS_CDN_BASE_URL` (Cloudflare R2)
 * - Local dev (no geo header and `NETLIFY !== "true"`) -> `undefined` (stay on local routes)
 */
export function resolveCdnBaseUrlForHeaders(
  headers: { get(name: string): string | null },
  env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {},
): string | undefined {
  const country = parseNetlifyGeoCountry(headers);
  const cnRoot = normalizeAudioBase(env.CN_CDN_BASE_URL ?? env.NEXT_PUBLIC_CN_CDN_BASE_URL);
  const overseasRoot = normalizeAudioBase(env.OVERSEAS_CDN_BASE_URL ?? env.NEXT_PUBLIC_OVERSEAS_CDN_BASE_URL);
  if (country === "CN") {
    return cnRoot ?? overseasRoot;
  }
  if (country) {
    return overseasRoot;
  }
  if (env.NETLIFY === "true") {
    return overseasRoot;
  }
  return undefined;
}

/** @deprecated Prefer `resolveCdnBaseUrlForHeaders` (handles both CN and Overseas CDNs). */
export const resolveCnCdnBaseUrlForHeaders = resolveCdnBaseUrlForHeaders;

/**
 * Select the exam listening audio base URL based on Netlify geo region:
 * - Mainland China (`CN`): `EXAM_AUDIO_CN_BASE_URL` > `${CN_CDN_BASE_URL}/exams/audio` > `${OVERSEAS_CDN_BASE_URL}/exams/audio`
 * - Outside China: `${OVERSEAS_CDN_BASE_URL}/exams/audio` > `NEXT_PUBLIC_EXAM_AUDIO_BASE_URL` > `/exams/audio`
 * - Local dev: `NEXT_PUBLIC_EXAM_AUDIO_BASE_URL` > `/exams/audio`
 */
export function resolveExamAudioBaseUrlForHeaders(
  headers: { get(name: string): string | null },
  env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {},
): string {
  const defaultBase = normalizeAudioBase(env.NEXT_PUBLIC_EXAM_AUDIO_BASE_URL) ?? "/exams/audio";
  const country = parseNetlifyGeoCountry(headers);
  if (country === "CN") {
    const explicitAudioCn = normalizeAudioBase(env.EXAM_AUDIO_CN_BASE_URL ?? env.NEXT_PUBLIC_EXAM_AUDIO_CN_BASE_URL);
    if (explicitAudioCn) return explicitAudioCn;
  }
  const regionRoot = resolveCdnBaseUrlForHeaders(headers, env);
  if (regionRoot) return `${regionRoot}/exams/audio`;
  return defaultBase;
}

/**
 * Resolve audio URL for a listening track.
 * Supports server-selected region base URL (e.g. Aliyun CDN for CN, Netlify `public` for overseas).
 */
export function resolveExamAudioUrl(
  examId: string,
  audioFile: string,
  baseUrlOverride?: string,
): string {
  const base = normalizeAudioBase(baseUrlOverride)
    ?? normalizeAudioBase(typeof process !== "undefined" ? process.env.NEXT_PUBLIC_EXAM_AUDIO_BASE_URL : undefined)
    ?? "/exams/audio";
  return `${base}/${examId}/${audioFile}`;
}

export function resolveExamAssetUrl(
  level: ExamLevel,
  year: number | string,
  filename: string,
  cnCdnBaseUrl?: string,
): string {
  const cdnBase = normalizeAudioBase(cnCdnBaseUrl);
  if (cdnBase) {
    return `${cdnBase}/exams/assets/${level.toLowerCase()}/${year}/${encodeURIComponent(filename)}`;
  }
  return `/api/exam-assets/${level.toLowerCase()}/${year}/${encodeURIComponent(filename)}`;
}

export function resolveExamPaperUrl(
  examId: string,
  version: string,
  cnCdnBaseUrl?: string,
): string {
  const cdnBase = normalizeAudioBase(cnCdnBaseUrl);
  if (cdnBase) {
    return `${cdnBase}/exams/papers/${encodeURIComponent(examId)}.json?v=${encodeURIComponent(version)}`;
  }
  return `/api/exams/${encodeURIComponent(examId)}`;
}

// Rich-text inline micro-syntax token types
export type ExamInlineToken =
  | { type: "text"; value: string }
  | { type: "ruby"; base: string; reading: string }
  | { type: "underline"; tokens: ExamInlineToken[]; anchorId?: string }
  | { type: "blank"; index: number }
  | { type: "slot"; number: string }
  | { type: "note"; id: number }
  | { type: "star-slots" };

/**
 * Parses safe JLPT inline micro-syntax:
 * - {漢字|かんじ} -> ruby
 * - [[u:...]] or [[u1:...]] -> underline (with optional anchor id "u1")
 * - [[blank]] -> single/double fill-in-the-blank slot
 * - [[slot:22]] -> cloze passage boxed number
 * - [[note:1]] -> footnote badge
 * - [[star-slots]] -> 4-slot star ordering placeholder
 */
export function parseExamInline(input: string): ExamInlineToken[] {
  const tokens: ExamInlineToken[] = [];
  const pattern = /(\[\[u(\d*):([\s\S]*?)\]\]|\[\[blank\]\]|\[\[slot:(\d+)\]\]|\[\[note:(\d+)\]\]|\[\[star-slots\]\]|\{([^|{}]+)\|([^|{}]+)\})/g;
  let last = 0;
  let blankIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(input)) !== null) {
    if (match.index > last) {
      tokens.push({ type: "text", value: input.slice(last, match.index) });
    }
    const full = match[1];
    if (full.startsWith("[[u")) {
      const anchorNum = match[2];
      const inner = match[3];
      tokens.push({
        type: "underline",
        tokens: parseExamInline(inner),
        ...(anchorNum ? { anchorId: `u${anchorNum}` } : {}),
      });
    } else if (full === "[[blank]]") {
      tokens.push({ type: "blank", index: blankIndex++ });
    } else if (match[4]) {
      tokens.push({ type: "slot", number: match[4] });
    } else if (match[5]) {
      tokens.push({ type: "note", id: Number(match[5]) });
    } else if (full === "[[star-slots]]") {
      tokens.push({ type: "star-slots" });
    } else if (match[6] && match[7]) {
      tokens.push({ type: "ruby", base: match[6], reading: match[7] });
    }
    last = pattern.lastIndex;
  }
  if (last < input.length) {
    tokens.push({ type: "text", value: input.slice(last) });
  }
  return tokens;
}
