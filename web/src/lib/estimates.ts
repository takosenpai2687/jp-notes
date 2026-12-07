import { cache } from "react";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { examLevels } from "./exam-models.ts";
import type { ExamLevel } from "./exam-models.ts";
import { answerKeySourceSchema, flattenEstimateQuestions, summarizeAnswerKey } from "./estimate-models.ts";
import type { AnswerKey, AnswerKeySummary } from "./estimate-models.ts";

const contentRoot = process.env.NODE_ENV === "production"
  ? path.join(process.cwd(), ".netlify-content")
  : path.resolve(process.cwd(), "..");
export const answerKeysRoot = path.join(contentRoot, "exams", "answer-keys");

// Newest session first, then N5 -> N1 within a session.
export const loadAnswerKeys = cache((): AnswerKey[] => {
  if (!existsSync(answerKeysRoot)) return [];
  const sessions = readdirSync(answerKeysRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}$/.test(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => b.localeCompare(a));
  const keys: AnswerKey[] = [];
  for (const session of sessions) {
    for (const level of examLevels) {
      const relative = `${session}/${level.toLowerCase()}.json`;
      const filePath = path.join(answerKeysRoot, session, `${level.toLowerCase()}.json`);
      if (!existsSync(filePath)) continue;
      const raw = readFileSync(filePath, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
      const parsed = answerKeySourceSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) throw new Error(`Invalid answer key ${relative}: ${parsed.error.message}`);
      if (parsed.data.level !== level || parsed.data.session !== session) {
        throw new Error(`Answer key ${relative} does not match its level/session path`);
      }
      keys.push({
        ...parsed.data,
        version: createHash("sha256").update(raw).digest("hex").slice(0, 20),
        questionCount: flattenEstimateQuestions(parsed.data).length,
      });
    }
  }
  return keys;
});

export function getAnswerKeySummaries(level?: ExamLevel): AnswerKeySummary[] {
  return loadAnswerKeys().filter((key) => !level || key.level === level).map(summarizeAnswerKey);
}

export function getAnswerKey(id: string): AnswerKey | undefined {
  return loadAnswerKeys().find((key) => key.id === id);
}
