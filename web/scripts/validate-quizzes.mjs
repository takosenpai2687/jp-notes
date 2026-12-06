import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { levels, quizSchema } from "../src/lib/models.ts";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = path.resolve(webRoot, "..");
const notesRoot = path.join(repoRoot, "notes", "raw");
const quizRoot = path.join(repoRoot, "quiz");

const args = process.argv.slice(2);
const showMissingOnly = args.includes("--missing");
const targetFiles = args.filter((arg) => !arg.startsWith("--"));

const NON_QUIZ_NOTES = new Set(["0.课程地址.md", "0.N4语法导图.md", "0.N3语法框架.md"]);

// Level-relative POSIX paths, recursing into chapter folders (same order as web/src/lib/content.ts).
function listFiles(dir, ext, prefix = "") {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() || (entry.isFile() && entry.name.endsWith(ext)))
    .sort((a, b) => a.name.localeCompare(b.name, "zh-CN", { numeric: true }))
    .flatMap((entry) => entry.isDirectory()
      ? listFiles(path.join(dir, entry.name), ext, `${prefix}${entry.name}/`)
      : [`${prefix}${entry.name}`]);
}

function findMissingNotes() {
  const missing = [];
  for (const level of levels) {
    const folder = level.toLowerCase();
    const noteFiles = listFiles(path.join(notesRoot, folder), ".md");
    const quizBases = new Set(
      listFiles(path.join(quizRoot, folder), ".json").map((file) => file.slice(0, -5).normalize("NFC")),
    );
    for (const noteFile of noteFiles) {
      if (NON_QUIZ_NOTES.has(path.posix.basename(noteFile))) continue;
      const base = noteFile.slice(0, -3).normalize("NFC");
      if (!quizBases.has(base)) {
        missing.push({
          level,
          notePath: `notes/raw/${folder}/${noteFile}`,
          expectedQuizPath: `quiz/${folder}/${base}.json`,
        });
      }
    }
  }
  return missing;
}

if (showMissingOnly) {
  const missing = findMissingNotes();
  if (missing.length === 0) {
    console.log("[quiz:validate] All notes have paired quiz JSONs (0 missing).");
  } else {
    console.log(`[quiz:validate] Missing quizzes (${missing.length}):`);
    for (const item of missing) {
      console.log(`  - ${item.notePath}  ->  ${item.expectedQuizPath}`);
    }
  }
  process.exit(0);
}

function resolveQuizPaths() {
  if (targetFiles.length > 0) {
    return targetFiles.map((file) => {
      const candidate = path.isAbsolute(file) ? file : path.resolve(repoRoot, file);
      if (existsSync(candidate)) return candidate;
      const webCandidate = path.resolve(webRoot, file);
      if (existsSync(webCandidate)) return webCandidate;
      throw new Error(`Quiz file not found: ${file}`);
    });
  }
  const all = [];
  for (const level of levels) {
    const folder = level.toLowerCase();
    for (const file of listFiles(path.join(quizRoot, folder), ".json")) {
      all.push(path.join(quizRoot, folder, file));
    }
  }
  return all;
}

function validateQuizFile(fullPath) {
  const rel = path.relative(repoRoot, fullPath).replaceAll("\\", "/");
  const errors = [];
  const warnings = [];

  let parsedJson;
  try {
    const raw = readFileSync(fullPath, "utf8").replace(/^\uFEFF/, "");
    parsedJson = JSON.parse(raw);
  } catch (err) {
    return { rel, errors: [`Invalid JSON: ${err instanceof Error ? err.message : String(err)}`], warnings, count: 0 };
  }

  const schemaResult = quizSchema.safeParse(parsedJson);
  if (!schemaResult.success) {
    return { rel, errors: [`Schema error: ${schemaResult.error.message}`], warnings, count: 0 };
  }

  const quiz = schemaResult.data;
  const folder = path.relative(quizRoot, fullPath).split(path.sep)[0].toUpperCase();
  if (folder !== quiz.level) {
    errors.push(`Folder level (${folder}) does not match quiz.level (${quiz.level}).`);
  }

  const answerCounts = [0, 0, 0, 0];
  let streak = 0;
  let lastAnswer = -1;
  const answerTexts = new Set();

  quiz.questions.forEach((q, idx) => {
    const qNum = idx + 1;
    const normalizedOptions = q.options.map((opt) => opt.trim().normalize("NFC"));
    if (new Set(normalizedOptions).size !== q.options.length) {
      errors.push(`Q${qNum}: duplicate options detected (${JSON.stringify(q.options)}).`);
    }
    if (!/[＿_]{1,}|（\s*）|\(\s*\)|★/.test(q.stem)) {
      warnings.push(`Q${qNum}: stem has no visible blank marker (＿＿＿).`);
    }
    if (!q.source?.trim()) {
      errors.push(`Q${qNum}: missing required 'source' label.`);
    }
    answerCounts[q.answer] += 1;
    answerTexts.add(normalizedOptions[q.answer]);
    if (q.answer === lastAnswer) {
      streak += 1;
      if (streak >= 3) {
        warnings.push(`Q${qNum}: answer index ${q.answer} repeated ${streak + 1} times in a row.`);
      }
    } else {
      streak = 0;
      lastAnswer = q.answer;
    }
  });

  const hasTwoOptionOnly = quiz.questions.every((q) => q.options.length === 2);
  if (quiz.questions.length >= 6) {
    const maxShare = Math.max(...answerCounts) / quiz.questions.length;
    const threshold = hasTwoOptionOnly ? 0.65 : 0.5;
    if (maxShare > threshold) {
      warnings.push(`Skewed answer distribution [${answerCounts.join(", ")}] (max ${(maxShare * 100).toFixed(0)}%).`);
    }
    if (answerTexts.size === 1) {
      warnings.push(`Every question has the exact same answer string "${[...answerTexts][0]}".`);
    }
  }

  const verbatimExamCount = quiz.questions.filter((q) => /^(?:真题|例题|第一大题|第二大题)/.test(q.source ?? "")).length;
  if (quiz.questions.length > 10 && verbatimExamCount < quiz.questions.length) {
    warnings.push(`Exceeds 10-question cap (${quiz.questions.length}q, only ${verbatimExamCount} verbatim 真题/例题).`);
  }

  return { rel, errors, warnings, count: quiz.questions.length, answerCounts };
}

const files = resolveQuizPaths();
let totalErrors = 0;
let totalWarnings = 0;
let totalQuestions = 0;

for (const file of files) {
  const res = validateQuizFile(file);
  totalErrors += res.errors.length;
  totalWarnings += res.warnings.length;
  totalQuestions += res.count;

  if (res.errors.length > 0 || res.warnings.length > 0 || targetFiles.length > 0) {
    const dist = res.answerCounts ? ` | dist=[${res.answerCounts.join(",")}]` : "";
    console.log(`${res.errors.length ? "FAIL" : res.warnings.length ? "WARN" : "PASS"} ${res.rel} (${res.count}q${dist})`);
    for (const e of res.errors) console.log(`  [ERROR] ${e}`);
    for (const w of res.warnings) console.log(`  [WARN]  ${w}`);
  }
}

const missing = targetFiles.length === 0 ? findMissingNotes() : [];
console.log(
  `[quiz:validate] Checked ${files.length} quiz file(s), ${totalQuestions} questions | Errors: ${totalErrors} | Warnings: ${totalWarnings}` +
    (targetFiles.length === 0 ? ` | Missing notes without quiz: ${missing.length}` : ""),
);

if (totalErrors > 0) process.exit(1);
