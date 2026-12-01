import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { getExamPaper, getExamSummaries, loadExams } from "../src/lib/exams.ts";
import {
  flattenExamQuestions,
  gradeExam,
  parseExamInline,
  parseNetlifyGeoCountry,
  resolveCdnBaseUrlForHeaders,
  resolveCnCdnBaseUrlForHeaders,
  resolveExamAssetUrl,
  resolveExamAudioBaseUrlForHeaders,
  resolveExamAudioUrl,
  resolveExamPaperUrl,
} from "../src/lib/exam-models.ts";
import { createFreshExamDraft, parseExamDraft } from "../src/lib/exam-draft.ts";

test("all official JLPT exams (N5-N1) load with all illustrations and audio metadata", () => {
  const papers = loadExams();
  const expected: Record<string, { questions: number; minutes: number; sections: number; level: "N5" | "N4" | "N3" | "N2" | "N1"; folder: string }> = {
    "n5-2018": { questions: 91, minutes: 105, sections: 3, level: "N5", folder: "2018" },
    "n5-2012": { questions: 89, minutes: 105, sections: 3, level: "N5", folder: "2012" },
    "n4-2024-07": { questions: 85, minutes: 115, sections: 3, level: "N4", folder: "2024-07" },
    "n4-2021-07": { questions: 85, minutes: 115, sections: 3, level: "N4", folder: "2021-07" },
    "n4-2018": { questions: 98, minutes: 125, sections: 3, level: "N4", folder: "2018" },
    "n4-2012": { questions: 97, minutes: 125, sections: 3, level: "N4", folder: "2012" },
    "n3-2018": { questions: 102, minutes: 140, sections: 3, level: "N3", folder: "2018" },
    "n3-2012": { questions: 99, minutes: 140, sections: 3, level: "N3", folder: "2012" },
    "n2-2018": { questions: 107, minutes: 155, sections: 2, level: "N2", folder: "2018" },
    "n2-2012": { questions: 106, minutes: 155, sections: 2, level: "N2", folder: "2012" },
    "n1-2018": { questions: 107, minutes: 170, sections: 2, level: "N1", folder: "2018" },
    "n1-2012": { questions: 105, minutes: 170, sections: 2, level: "N1", folder: "2012" },
  };
  assert.equal(papers.length, Object.keys(expected).length, "All official JLPT papers must load");

  const repoRoot = path.resolve(process.cwd(), "..");
  for (const [id, spec] of Object.entries(expected)) {
    const paper = getExamPaper(id);
    assert.ok(paper, `Missing exam paper: ${id}`);
    assert.equal(paper.level, spec.level, `${id} level mismatch`);
    assert.equal(paper.questionCount, spec.questions, `${id} question count mismatch`);
    assert.equal(paper.totalMinutes, spec.minutes, `${id} duration mismatch`);
    assert.equal(paper.sections.length, spec.sections, `${id} section count mismatch`);

    const localAudioRoot = path.join(process.cwd(), "public", "exams", "audio");
    const hasLocalAudio = existsSync(localAudioRoot);
    const assetsDir = path.join(repoRoot, "exams", "jlpt", paper.level.toLowerCase(), spec.folder, "assets");
    for (const sec of paper.sections) {
      for (const group of sec.groups) {
        if (group.audioFile) {
          assert.match(group.audioFile, /\.mp3$/i, `Invalid audio filename: ${id}/${group.audioFile}`);
          if (hasLocalAudio) {
            const audioPath = path.join(localAudioRoot, paper.id, group.audioFile);
            assert.ok(existsSync(audioPath), `Missing public audio: ${audioPath}`);
          }
        }
        if (group.example?.image) {
          assert.ok(existsSync(path.join(assetsDir, group.example.image)), `Missing example image: ${id}/${group.example.image}`);
        }
        for (const unit of group.units) {
          if (unit.passage?.image) {
            assert.ok(existsSync(path.join(assetsDir, unit.passage.image)), `Missing passage image: ${id}/${unit.passage.image}`);
          }
          for (const q of unit.questions) {
            if (q.image) {
              assert.ok(existsSync(path.join(assetsDir, q.image)), `Missing question image: ${id}/${q.image}`);
            }
          }
        }
      }
    }
  }

  for (const lvl of ["N5", "N4", "N3", "N2", "N1"] as const) {
    const summaries = getExamSummaries(lvl);
    const expectedYears = lvl === "N4" ? [2024, 2021, 2018, 2012] : [2018, 2012];
    assert.deepEqual(
      summaries.map((s) => s.year),
      expectedYears,
      `${lvl} papers should sort newest first`,
    );
  }
});

test("gradeExam computes N1 3-bucket 180-point reference estimate accurately", () => {
  const n1 = getExamPaper("n1-2018")!;
  const all = flattenExamQuestions(n1);
  const perfectAnswers: Record<string, number | null> = {};
  for (const item of all) perfectAnswers[item.question.key] = item.question.answer;

  const fullResult = gradeExam(n1, {
    id: crypto.randomUUID(),
    examId: n1.id,
    version: n1.version,
    mode: "mock",
    sectionIds: n1.sections.map((s) => s.id),
    answers: perfectAnswers,
    sectionDurations: { "language-reading": 5400, listening: 3300 },
    durationSeconds: 8700,
    completedAt: new Date().toISOString(),
  });
  assert.equal(fullResult.correct, 107);
  assert.equal(fullResult.percent, 100);
  assert.equal(fullResult.estimatedScore?.total, 180);
  assert.equal(fullResult.estimatedScore?.buckets.length, 3);
  assert.equal(fullResult.estimatedScore?.passed, true);
});

test("gradeExam computes full-paper 180-point reference estimate and section-only practice results", () => {
  const n5 = getExamPaper("n5-2018")!;
  const all = flattenExamQuestions(n5);
  const perfectAnswers: Record<string, number | null> = {};
  for (const item of all) perfectAnswers[item.question.key] = item.question.answer;

  const fullResult = gradeExam(n5, {
    id: crypto.randomUUID(),
    examId: n5.id,
    version: n5.version,
    mode: "mock",
    sectionIds: n5.sections.map((s) => s.id),
    answers: perfectAnswers,
    sectionDurations: { vocabulary: 600, "grammar-reading": 1200, listening: 1500 },
    durationSeconds: 3300,
    completedAt: new Date().toISOString(),
  });
  assert.equal(fullResult.correct, 91);
  assert.equal(fullResult.percent, 100);
  assert.equal(fullResult.estimatedScore?.total, 180);
  assert.equal(fullResult.estimatedScore?.passed, true);

  const partialResult = gradeExam(n5, {
    id: crypto.randomUUID(),
    examId: n5.id,
    version: n5.version,
    mode: "practice",
    sectionIds: ["vocabulary"],
    answers: { "v-1": 3, "v-2": 1 }, // v-1 right, v-2 wrong, rest blank
    sectionDurations: { vocabulary: 120 },
    durationSeconds: 120,
    completedAt: new Date().toISOString(),
  });
  assert.equal(partialResult.total, 35);
  assert.equal(partialResult.correct, 1);
  assert.equal(partialResult.answered, 2);
  assert.equal(partialResult.estimatedScore, undefined);
});

test("exam draft supports mid-exam save and resume with timer, memos, and star placements", () => {
  const n4 = getExamPaper("n4-2018")!;
  const untimedDraft = createFreshExamDraft(n4, "mock", n4.sections.map((s) => s.id));
  assert.equal(untimedDraft.timed, false, "Default exam draft must be untimed");

  const draft = createFreshExamDraft(n4, "mock", n4.sections.map((s) => s.id), true);
  assert.equal(draft.timed, true);
  draft.answers["v-1"] = 2;
  draft.flagged = ["v-1", "gr-16"];
  draft.memos["l-4-1"] = "お茶もう一杯";
  draft.starPlacements["gr-16"] = [3, 0, 2, 1];
  draft.remainingSecondsBySection.vocabulary = 1234;

  const parsed = parseExamDraft(JSON.stringify(draft), n4);
  assert.ok(parsed);
  assert.equal(parsed.timed, true);
  assert.equal(parsed.answers["v-1"], 2);
  assert.deepEqual(parsed.flagged, ["v-1", "gr-16"]);
  assert.equal(parsed.memos["l-4-1"], "お茶もう一杯");
  assert.deepEqual(parsed.starPlacements["gr-16"], [3, 0, 2, 1]);
  assert.equal(parsed.remainingSecondsBySection.vocabulary, 1234);
});

test("parseExamInline parses ruby, underline anchors, blanks, cloze slots, and star slots", () => {
  const tokens = parseExamInline("{私|わたし}は [[u1:{学校|がっこう}]]へ [[blank]] [[slot:22]] [[star-slots]]");
  assert.equal(tokens[0].type, "ruby");
  assert.ok(tokens.some((t) => t.type === "underline" && t.anchorId === "u1"));
  assert.ok(tokens.some((t) => t.type === "blank"));
  assert.ok(tokens.some((t) => t.type === "slot" && t.number === "22"));
  assert.ok(tokens.some((t) => t.type === "star-slots"));
  assert.equal(resolveExamAudioUrl("n5-2018", "q1.mp3"), "/exams/audio/n5-2018/q1.mp3");
  assert.equal(
    resolveExamAudioUrl("n5-2018", "q1.mp3", "https://cdn.example.com/exams/audio/"),
    "https://cdn.example.com/exams/audio/n5-2018/q1.mp3",
  );
});

test("Netlify geo audio routing sends CN visitors to Aliyun CDN and overseas visitors to Netlify public", () => {
  const cnGeo = Buffer.from(JSON.stringify({ country: { code: "CN", name: "China" } }), "utf8").toString("base64");
  const jpGeo = Buffer.from(JSON.stringify({ country: { code: "JP", name: "Japan" } }), "utf8").toString("base64");
  const envWithAliyun = { EXAM_AUDIO_CN_BASE_URL: "https://aliyun-cdn.example.com/exams/audio/" };

  assert.equal(parseNetlifyGeoCountry(new Headers({ "x-nf-geo": cnGeo })), "CN");
  assert.equal(parseNetlifyGeoCountry(new Headers({ "x-nf-geo": jpGeo })), "JP");
  assert.equal(parseNetlifyGeoCountry(new Headers({ "x-nf-geo": "{\"country\":{\"code\":\"cn\"}}" })), "CN");
  assert.equal(parseNetlifyGeoCountry(new Headers({ "x-country": "us" })), "US");
  assert.equal(parseNetlifyGeoCountry(new Headers({ "x-nf-geo": "not-valid" })), undefined);

  assert.equal(
    resolveExamAudioBaseUrlForHeaders(new Headers({ "x-nf-geo": cnGeo }), envWithAliyun),
    "https://aliyun-cdn.example.com/exams/audio",
  );
  assert.equal(
    resolveExamAudioBaseUrlForHeaders(new Headers({ "x-nf-geo": jpGeo }), envWithAliyun),
    "/exams/audio",
  );
  assert.equal(
    resolveExamAudioBaseUrlForHeaders(new Headers(), envWithAliyun),
    "/exams/audio",
  );
  assert.equal(
    resolveExamAudioBaseUrlForHeaders(new Headers({ "x-nf-geo": cnGeo }), {}),
    "/exams/audio",
  );

  const envUnified = { CN_CDN_BASE_URL: "https://cn.example.com/" };
  assert.equal(resolveCnCdnBaseUrlForHeaders(new Headers({ "x-nf-geo": cnGeo }), envUnified), "https://cn.example.com");
  assert.equal(resolveCnCdnBaseUrlForHeaders(new Headers({ "x-nf-geo": jpGeo }), envUnified), undefined);
  assert.equal(
    resolveExamAudioBaseUrlForHeaders(new Headers({ "x-nf-geo": cnGeo }), envUnified),
    "https://cn.example.com/exams/audio",
  );

  const envDual = {
    CN_CDN_BASE_URL: "https://aliyun.example.com/jp-notes/",
    OVERSEAS_CDN_BASE_URL: "https://r2.example.com/jp-notes/",
  };
  assert.equal(resolveCdnBaseUrlForHeaders(new Headers({ "x-nf-geo": cnGeo }), envDual), "https://aliyun.example.com/jp-notes");
  assert.equal(resolveCdnBaseUrlForHeaders(new Headers({ "x-nf-geo": jpGeo }), envDual), "https://r2.example.com/jp-notes");
  assert.equal(resolveCdnBaseUrlForHeaders(new Headers(), envDual), undefined);
  assert.equal(resolveCdnBaseUrlForHeaders(new Headers(), { ...envDual, NETLIFY: "true" }), "https://r2.example.com/jp-notes");
  assert.equal(
    resolveExamAudioBaseUrlForHeaders(new Headers({ "x-nf-geo": jpGeo }), envDual),
    "https://r2.example.com/jp-notes/exams/audio",
  );
  assert.equal(
    resolveExamAssetUrl("N5", 2018, "r-q32-poster.webp", "https://cn.example.com/"),
    "https://cn.example.com/exams/assets/n5/2018/r-q32-poster.webp",
  );
  assert.equal(
    resolveExamAssetUrl("N5", 2018, "r-q32-poster.webp"),
    "/api/exam-assets/n5/2018/r-q32-poster.webp",
  );
  assert.equal(
    resolveExamPaperUrl("n4-2018", "abc123", "https://cn.example.com/"),
    "https://cn.example.com/exams/papers/n4-2018.json?v=abc123",
  );
  assert.equal(
    resolveExamPaperUrl("n4-2018", "abc123"),
    "/api/exams/n4-2018",
  );
});
