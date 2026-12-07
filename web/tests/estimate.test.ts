import { test } from "node:test";
import assert from "node:assert/strict";
import { getAnswerKey, loadAnswerKeys } from "../src/lib/estimates.ts";
import {
  answerKeySourceSchema,
  buildEstimateRecord,
  computeEstimate,
  estimateRecordSchema,
  flattenEstimateQuestions,
  parseEstimateMarks,
} from "../src/lib/estimate-models.ts";
import { emptyProgress, mergeProgress, progressSchema } from "../src/lib/models.ts";
import type { AnswerKeySource, EstimateMarks } from "../src/lib/estimate-models.ts";

function markFirst(key: AnswerKeySource, sectionId: string, count: number, mark: "wrong" | "unsure", skip = 0): EstimateMarks {
  const picked = flattenEstimateQuestions(key).filter((q) => q.sectionId === sectionId).slice(skip, skip + count);
  assert.equal(picked.length, count, `not enough ${sectionId} questions`);
  return Object.fromEntries(picked.map((q) => [q.key, mark]));
}

test("2026 answer keys load with the current question counts per level", () => {
  const counts = Object.fromEntries(loadAnswerKeys().map((key) => [key.id, key.questionCount]));
  assert.deepEqual(counts, {
    "n5-2026-12": 0, "n4-2026-12": 85, "n3-2026-12": 101, "n2-2026-12": 101, "n1-2026-12": 96,
    "n5-2026-07": 67, "n4-2026-07": 85, "n3-2026-07": 101, "n2-2026-07": 101, "n1-2026-07": 96,
  });
  assert.equal(getAnswerKey("n5-2026-12")?.status, "pending");
  for (const key of loadAnswerKeys()) {
    const keys = flattenEstimateQuestions(key).map((q) => q.key);
    assert.equal(new Set(keys).size, keys.length, `${key.id} has duplicate question keys`);
  }
});

test("N4 estimate scales the two official sections and checks both pass marks", () => {
  const key = getAnswerKey("n4-2026-12")!;
  const marks = {
    ...markFirst(key, "vocabulary", 4, "wrong"),
    ...markFirst(key, "grammar", 4, "wrong"),
    ...markFirst(key, "reading", 1, "wrong"),
    ...markFirst(key, "listening", 6, "wrong"),
  };
  const result = computeEstimate(key, marks);
  assert.deepEqual([result.correct, result.wrong, result.unsure, result.total], [70, 15, 0, 85]);
  assert.deepEqual(result.buckets.map((b) => [b.id, b.mid, b.max, b.passMin]), [
    ["lang-reading", 101, 120, 38],
    ["listening", 47, 60, 19],
  ]);
  assert.deepEqual(result.score, { low: 148, mid: 148, high: 148 });
  assert.equal(result.passTotal, 90);
  assert.equal(result.verdict, "passed");
  assert.equal(result.nearLine, false);
});

test("unsure answers widen the range without moving the confirmed score", () => {
  const key = getAnswerKey("n4-2026-12")!;
  const result = computeEstimate(key, {
    ...markFirst(key, "listening", 6, "wrong"),
    ...markFirst(key, "listening", 4, "unsure", 6),
  });
  const listening = result.buckets.find((b) => b.id === "listening")!;
  // 28 listening questions: 18 right, 6 wrong, 4 unsure.
  assert.deepEqual([listening.low, listening.mid, listening.high], [39, 43, 47]);
  assert.deepEqual(result.score, { low: 159, mid: 163, high: 167 });
  assert.equal(result.unsure, 4);
});

test("N1 uses three 60-point sections and a failed section blocks a pass regardless of total", () => {
  const key = getAnswerKey("n1-2026-07")!;
  // 30 listening questions with 21 wrong -> 9/30 = 18 points, one short of the sectional minimum.
  const failed = computeEstimate(key, markFirst(key, "listening", 21, "wrong"));
  assert.deepEqual(failed.buckets.map((b) => [b.id, b.mid]), [["language", 60], ["reading", 60], ["listening", 18]]);
  assert.equal(failed.score.mid, 138);
  assert.equal(failed.passTotal, 100);
  assert.equal(failed.verdict, "failed");

  // Turning one of those into "unsure" makes the outcome depend on it.
  const borderline = computeEstimate(key, {
    ...markFirst(key, "listening", 20, "wrong"),
    ...markFirst(key, "listening", 1, "unsure", 20),
  });
  assert.deepEqual(borderline.buckets.at(-1) && [borderline.buckets.at(-1)!.low, borderline.buckets.at(-1)!.high], [18, 20]);
  assert.equal(borderline.verdict, "borderline");
});

test("pass marks differ per level", () => {
  const passTotals = Object.fromEntries(["n1", "n2", "n3", "n4", "n5"].map((level) =>
    [level, computeEstimate(getAnswerKey(`${level}-2026-07`)!, {}).passTotal]));
  assert.deepEqual(passTotals, { n1: 100, n2: 90, n3: 95, n4: 90, n5: 80 });
});

test("questions without any answer default to unsure, and source conflicts are flagged", () => {
  const source = answerKeySourceSchema.parse({
    id: "n5-2026-07", level: "N5", session: "2026-07", status: "ready", updatedAt: "2026-12-07",
    source: { name: "test", url: "https://example.com/" },
    sections: [
      { id: "vocabulary", domain: "vocabulary", title: "文字・語彙", groups: [
        { label: "問題1", title: "漢字読み", start: 1, answers: "1??", hints: ["", "川（かわ）", ""], disputed: { "1": "3" } },
      ] },
      { id: "listening", domain: "listening", title: "聴解", groups: [{ label: "問題1", title: "課題理解", start: 1, answers: "12" }] },
    ],
  });
  const questions = flattenEstimateQuestions(source);
  assert.deepEqual(questions.map((q) => [q.number, q.answer, q.verifiable, q.disputed]), [
    [1, 1, true, "3"], [2, null, true, undefined], [3, null, false, undefined], [1, 1, true, undefined], [2, 2, true, undefined],
  ]);
  const result = computeEstimate(source, {});
  assert.deepEqual([result.correct, result.unsure], [4, 1]);
  assert.deepEqual([result.buckets[0].low, result.buckets[0].high], [80, 120]);
});

test("estimate records recompute their summary, drop stale marks and merge by latest write", () => {
  const key = getAnswerKey("n4-2026-12")!;
  const [first, second] = flattenEstimateQuestions(key);
  const record = buildEstimateRecord(key, {
    keyId: key.id, version: "older-revision", updatedAt: "2026-12-07T04:00:00.000Z",
    marks: { [first.key]: "wrong", [second.key]: "correct", "ghost-1-1": "wrong" },
  });
  assert.deepEqual(record.marks, { [first.key]: "wrong" });
  assert.equal(record.version, key.version);
  assert.deepEqual([record.level, record.session, record.correct, record.wrong, record.total], ["N4", "2026-12", 84, 1, 85]);
  assert.equal(record.score.mid, computeEstimate(key, record.marks).score.mid);
  assert.equal(estimateRecordSchema.safeParse(record).success, true);
  assert.throws(() => buildEstimateRecord(key, { keyId: "n3-2026-12", version: key.version, marks: {}, updatedAt: record.updatedAt }));

  const newer = buildEstimateRecord(key, { keyId: key.id, version: key.version, marks: {}, updatedAt: "2026-12-07T05:00:00.000Z" });
  const guest = { ...emptyProgress(), estimates: [record] };
  assert.deepEqual(mergeProgress(guest, { attempts: [], reads: [], estimates: [newer] }).estimates, [newer]);
  assert.deepEqual(mergeProgress({ ...emptyProgress(), estimates: [newer] }, guest).estimates, [newer]);
  // Progress saved before estimates existed still parses.
  assert.deepEqual(progressSchema.parse({ attempts: [], reads: [] }).estimates, []);
});

test("stored marks are filtered against the answer key, and malformed keys are rejected", () => {
  const key = getAnswerKey("n4-2026-12")!;
  const first = flattenEstimateQuestions(key)[0].key;
  assert.deepEqual(parseEstimateMarks({ [first]: "wrong", "ghost-1-1": "wrong", "listening-1-1": "maybe" }, key), { [first]: "wrong" });
  assert.deepEqual(parseEstimateMarks("oops", key), {});

  const base = {
    id: "n4-2026-12", level: "N4", session: "2026-12", status: "ready", updatedAt: "2026-12-07",
    source: { name: "test", url: "https://example.com/" },
    sections: [{ id: "listening", domain: "listening", title: "聴解", groups: [{ label: "問題1", title: "課題理解", start: 1, answers: "12" }] }],
  };
  assert.equal(answerKeySourceSchema.safeParse(base).success, true);
  assert.equal(answerKeySourceSchema.safeParse({ ...base, id: "n3-2026-12" }).success, false);
  assert.equal(answerKeySourceSchema.safeParse({ ...base, sections: [] }).success, false);
  const group = base.sections[0].groups[0];
  const withGroup = (patch: object) => ({ ...base, sections: [{ ...base.sections[0], groups: [{ ...group, ...patch }] }] });
  assert.equal(answerKeySourceSchema.safeParse(withGroup({ hints: ["only one"] })).success, false);
  assert.equal(answerKeySourceSchema.safeParse(withGroup({ disputed: { "9": "1" } })).success, false);
  assert.equal(answerKeySourceSchema.safeParse(withGroup({ answers: "15" })).success, false);
});
