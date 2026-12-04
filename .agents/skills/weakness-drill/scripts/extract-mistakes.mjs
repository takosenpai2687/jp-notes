#!/usr/bin/env node
/**
 * Extract wrong and unanswered JLPT exam questions from exported progress JSON.
 *
 * Usage:
 *   node .agents/skills/weakness-drill/scripts/extract-mistakes.mjs <progress.json> [--level N4] [--exam n4-2024-07] [--all] [--json]
 *   cat progress.json | node .agents/skills/weakness-drill/scripts/extract-mistakes.mjs - [--level N4]
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

function parseArgs(argv) {
  const args = { input: null, level: null, exam: null, all: false, json: false, includeUnanswered: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--level" && argv[i + 1]) args.level = argv[++i].toUpperCase();
    else if (a === "--exam" && argv[i + 1]) args.exam = argv[++i];
    else if (a === "--all") args.all = true;
    else if (a === "--json") args.json = true;
    else if (a === "--wrong-only") args.includeUnanswered = false;
    else if (!args.input) args.input = a;
  }
  return args;
}

function findRepoRoot(startDir) {
  let dir = path.resolve(startDir);
  while (true) {
    if (existsSync(path.join(dir, "exams", "jlpt"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) throw new Error("Could not locate exams/jlpt directory from " + startDir);
    dir = parent;
  }
}

function loadExamMap(repoRoot) {
  const examsDir = path.join(repoRoot, "exams", "jlpt");
  const map = new Map();
  for (const levelEntry of readdirSync(examsDir, { withFileTypes: true })) {
    if (!levelEntry.isDirectory()) continue;
    const levelPath = path.join(examsDir, levelEntry.name);
    for (const yearEntry of readdirSync(levelPath, { withFileTypes: true })) {
      if (!yearEntry.isDirectory()) continue;
      const examFile = path.join(levelPath, yearEntry.name, "exam.json");
      if (!existsSync(examFile)) continue;
      const paper = JSON.parse(readFileSync(examFile, "utf8").replace(/^\uFEFF/, ""));
      map.set(paper.id, paper);
    }
  }
  return map;
}

function normalizeAttempts(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray(raw.examAttempts)) return raw.examAttempts;
  if (raw && raw.examId && raw.answers) return [raw];
  throw new Error("Input JSON must contain examAttempts[], an array of ExamAttempt, or a single ExamAttempt.");
}

function extractFromAttempt(attempt, paper, includeUnanswered) {
  const allowedSections = new Set(attempt.sectionIds || paper.sections.map((s) => s.id));
  const mistakes = [];
  const domainSummary = {};

  for (const section of paper.sections) {
    if (!allowedSections.has(section.id)) continue;
    for (const group of section.groups) {
      domainSummary[group.domain] ??= { total: 0, wrong: 0, unanswered: 0 };
      for (const unit of group.units) {
        for (const q of unit.questions) {
          domainSummary[group.domain].total++;
          const chosen = Object.prototype.hasOwnProperty.call(attempt.answers, q.key)
            ? attempt.answers[q.key]
            : null;
          const isUnanswered = chosen === null || chosen === undefined;
          const isWrong = !isUnanswered && chosen !== q.answer;
          if (isWrong) domainSummary[group.domain].wrong++;
          if (isUnanswered) domainSummary[group.domain].unanswered++;

          if (isWrong || (includeUnanswered && isUnanswered)) {
            mistakes.push({
              key: q.key,
              number: q.number,
              sectionId: section.id,
              sectionTitleZh: section.titleZh,
              groupId: group.id,
              groupLabel: group.label,
              groupTitleZh: group.titleZh,
              domain: group.domain,
              kind: group.kind,
              status: isUnanswered ? "unanswered" : "wrong",
              context: q.context || null,
              stem: q.stem,
              dialogue: q.dialogue || null,
              passageTitle: unit.passage?.title || null,
              passageExcerpt: unit.passage?.paragraphs ? unit.passage.paragraphs.join("\n") : null,
              options: q.options,
              userChoice: chosen,
              userChoiceText: isUnanswered ? null : q.options[chosen] ?? null,
              correctAnswer: q.answer,
              correctAnswerText: q.options[q.answer],
              starIndex: q.starIndex ?? null,
              explain: q.explain || null,
              translation: q.translation || null,
            });
          }
        }
      }
    }
  }

  return {
    examId: attempt.examId,
    level: paper.level,
    title: paper.title,
    mode: attempt.mode,
    completedAt: attempt.completedAt,
    correct: attempt.correct,
    total: attempt.total,
    percent: attempt.percent,
    domainSummary,
    mistakes,
  };
}

function formatMarkdown(results) {
  if (results.length === 0) return "No matching exam attempts found.\n";
  const lines = [];
  for (const r of results) {
    lines.push(`## ${r.title} (\`${r.examId}\`, ${r.level})`);
    lines.push(`- 完成时间: ${r.completedAt} | 模式: ${r.mode} | 得分: ${r.correct}/${r.total} (${r.percent}%)`);
    const ds = Object.entries(r.domainSummary)
      .map(([d, s]) => `${d}: 错 ${s.wrong} / 漏 ${s.unanswered} / 共 ${s.total}`)
      .join(" | ");
    if (ds) lines.push(`- 各模块: ${ds}`);
    lines.push("");
    if (r.mistakes.length === 0) {
      lines.push("全对，无错题。\n");
      continue;
    }
    for (const m of r.mistakes) {
      const tag = m.status === "unanswered" ? "未作答" : "错题";
      lines.push(`### [${tag}] ${m.key} (第${m.number}题) · ${m.domain} / ${m.groupTitleZh} (\`${m.kind}\`)`);
      if (m.passageTitle) lines.push(`- 文章: ${m.passageTitle}`);
      if (m.context) lines.push(`- 语境: ${m.context}`);
      if (m.stem) lines.push(`- 题干: ${m.stem}`);
      if (m.dialogue) {
        lines.push(`- 对话: ${m.dialogue.map((d) => `${d.speaker}: ${d.text}`).join(" / ")}`);
      }
      lines.push(`- 选项: ${m.options.map((o, i) => `${i + 1}. ${o}`).join("  |  ")}`);
      lines.push(
        `- 你的选择: ${m.userChoice === null ? "未作答" : `${m.userChoice + 1}. ${m.userChoiceText}`} | 正确答案: ${m.correctAnswer + 1}. ${m.correctAnswerText}`,
      );
      if (m.explain) lines.push(`- 解析: ${m.explain}`);
      lines.push("");
    }
  }
  return lines.join("\n");
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.input) {
    console.error("Usage: extract-mistakes.mjs <progress.json|-> [--level N4] [--exam n4-2024-07] [--all] [--wrong-only] [--json]");
    process.exit(1);
  }
  const rawText = args.input === "-" ? readFileSync(0, "utf8") : readFileSync(args.input, "utf8");
  const rawJson = JSON.parse(rawText.replace(/^\uFEFF/, ""));
  let attempts = normalizeAttempts(rawJson);
  if (args.level) attempts = attempts.filter((a) => (a.level || "").toUpperCase() === args.level);
  if (args.exam) attempts = attempts.filter((a) => a.examId === args.exam);

  attempts.sort((a, b) => Date.parse(b.completedAt || 0) - Date.parse(a.completedAt || 0));
  if (!args.all) {
    const seen = new Set();
    attempts = attempts.filter((a) => {
      const k = `${a.examId}:${(a.sectionIds || []).join(",")}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  const repoRoot = findRepoRoot(process.cwd());
  const examMap = loadExamMap(repoRoot);
  const results = [];
  for (const attempt of attempts) {
    const paper = examMap.get(attempt.examId);
    if (!paper) {
      console.error(`Warning: exam paper '${attempt.examId}' not found under exams/jlpt/`);
      continue;
    }
    results.push(extractFromAttempt(attempt, paper, args.includeUnanswered));
  }

  if (args.json) process.stdout.write(JSON.stringify(results, null, 2) + "\n");
  else process.stdout.write(formatMarkdown(results));
}

main();
