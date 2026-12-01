import { cache } from "react";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { examLevels, examPaperSourceSchema, flattenExamQuestions, summarizeExamPaper } from "./exam-models.ts";
import type { ExamLevel, ExamPaper, ExamSummary } from "./exam-models.ts";

const contentRoot = process.env.NODE_ENV === "production"
  ? path.join(process.cwd(), ".netlify-content")
  : path.resolve(process.cwd(), "..");
export const examsRoot = path.join(contentRoot, "exams", "jlpt");

export const loadExams = cache((): ExamPaper[] => {
  if (!existsSync(examsRoot)) return [];
  const papers: ExamPaper[] = [];
  for (const level of examLevels) {
    const levelDir = path.join(examsRoot, level.toLowerCase());
    if (!existsSync(levelDir)) continue;
    const years = readdirSync(levelDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && /^\d{4}(?:-\d{2})?$/.test(entry.name))
      .map((entry) => entry.name)
      .sort((a, b) => b.localeCompare(a));
    for (const year of years) {
      const filePath = path.join(levelDir, year, "exam.json");
      if (!existsSync(filePath)) continue;
      const raw = readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
      const normalizedRaw = raw.replace(/\r\n/g, "\n");
      const parsed = examPaperSourceSchema.safeParse(JSON.parse(normalizedRaw));
      if (!parsed.success) {
        throw new Error(`Invalid exam ${level}/${year}/exam.json: ${parsed.error.message}`);
      }
      if (parsed.data.level !== level) {
        throw new Error(`Exam level mismatch in ${level}/${year}/exam.json`);
      }
      if (parsed.data.status !== "verified") continue;
      const flat = flattenExamQuestions(parsed.data);
      const uniqueKeys = new Set(flat.map((item) => item.question.key));
      if (uniqueKeys.size !== flat.length) {
        throw new Error(`Duplicate question key in ${level}/${year}/exam.json`);
      }
      papers.push({
        ...parsed.data,
        version: createHash("sha256").update(normalizedRaw).digest("hex").slice(0, 20),
        questionCount: flat.length,
        totalMinutes: parsed.data.sections.reduce((sum, s) => sum + s.durationMinutes, 0),
      });
    }
  }
  return papers;
});

export function getExamSummaries(level?: ExamLevel): ExamSummary[] {
  const papers = loadExams();
  return papers
    .filter((paper) => !level || paper.level === level)
    .map(summarizeExamPaper);
}

export function getExamPaper(id: string): ExamPaper | undefined {
  return loadExams().find((paper) => paper.id === id);
}
