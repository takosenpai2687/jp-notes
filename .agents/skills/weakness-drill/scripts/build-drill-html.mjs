#!/usr/bin/env node
/**
 * Build a standalone interactive tako-jp-styled quiz HTML file from a drill JSON.
 *
 * Usage:
 *   node .agents/skills/weakness-drill/scripts/build-drill-html.mjs <drill.json> <output.html>
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [, , inputPath, outputPath] = process.argv;
if (!inputPath || !outputPath) {
  console.error("Usage: build-drill-html.mjs <drill.json> <output.html>");
  process.exit(1);
}

const drill = JSON.parse(readFileSync(inputPath, "utf8").replace(/^\uFEFF/, ""));
const payloadJson = JSON.stringify(drill).replace(/</g, "\\u003c");

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(drill.title)} · ${escapeHtml(drill.level)} 专项练习</title>
<style>
:root {
  --fs-meta: 13px;
  --ink: #24465b;
  --muted: #647d8e;
  --blue: #178dc5;
  --blue-dark: #096a9d;
  --line: #e2edf3;
  --sky: #e9f7fe;
  --green: #277b64;
  --rose: #ae4c43;
  --font-body: "Nunito Variable", "Microsoft YaHei", "PingFang SC", "Hiragino Kaku Gothic ProN", sans-serif;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body { margin: 0; color: var(--ink); background: #f7fbfe; font-family: var(--font-body); font-size: 14px; -webkit-font-smoothing: antialiased; }
button, summary { cursor: pointer; font: inherit; color: inherit; }
button:disabled { cursor: not-allowed; opacity: .6; }
button { transition: background .18s, color .18s, box-shadow .18s, border-color .18s, transform .15s; }
button:focus-visible, summary:focus-visible { outline: 3px solid #289dd0; outline-offset: 3px; }
h1, h2, h3, p { margin: 0; }
.wrap { max-width: 1060px; margin: 0 auto; padding: 28px 22px 60px; }

.button { display: inline-flex; min-height: 44px; align-items: center; justify-content: center; gap: 8px; padding: 10px 18px; border: 1px solid transparent; border-radius: 13px; font-size: 13px; font-weight: 750; line-height: 1.4; white-space: nowrap; }
.button.primary { color: #fff; background: linear-gradient(115deg, #229fd3, #178bc4); box-shadow: 0 4px 0 #147cad, 0 7px 15px #208bc419; }
.button.primary:not(:disabled):hover { background: linear-gradient(115deg, #1d96ca, #0879b4); box-shadow: 0 4px 0 #096995, 0 9px 18px #208bc429; }
.button.primary:not(:disabled):active { transform: translateY(2px); box-shadow: 0 2px 0 #147cad; }
.button.secondary { color: #4a6d83; border-color: #dce9f1; background: #fff; }
.button.secondary:not(:disabled):hover { background: #eff8fd; border-color: #9dcfe5; }
.button.full { width: 100%; }

.eyebrow { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 750; color: #3d8fb8; background: #eaf6fd; border: 1px solid #d5ebf7; padding: 4px 10px; border-radius: 999px; }
.quiz-heading { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 20px; flex-wrap: wrap; }
.quiz-heading h1 { font-size: clamp(23px, 2.4vw, 32px); font-weight: 850; letter-spacing: -.03em; margin-top: 10px; line-height: 1.4; }
.quiz-heading h1 > span { font-size: 12px; color: #7893a7; font-weight: 600; margin-left: 12px; white-space: nowrap; letter-spacing: 0; }
.quiz-heading p:not(.eyebrow) { font-size: 12px; color: #718c9e; margin-top: 6px; }
.quiz-clock { display: flex; align-items: center; gap: 8px; background: #fff; border: 1px solid #e0ecf4; border-radius: 12px; padding: 10px 14px; color: #5b8099; font-size: 15px; font-weight: 750; font-variant-numeric: tabular-nums; }

.quiz-progress-row { display: flex; align-items: center; gap: 16px; margin-bottom: 22px; }
.quiz-progress-track { flex: 1; height: 9px; background: #e2eff7; border-radius: 9px; overflow: hidden; }
.quiz-progress-track > div { height: 100%; width: 0%; border-radius: inherit; background: linear-gradient(90deg, #8fd7eb, #46a6d2); transition: width .35s cubic-bezier(.22,1,.36,1); }
.quiz-progress-row > span { font-size: 12px; color: #7290a4; white-space: nowrap; font-variant-numeric: tabular-nums; }
.quiz-progress-row > span > strong { color: #3589b2; }
.map-toggle { display: none; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 10px; border: 1px solid #dceaf3; background: #fff; color: #4d7894; font-size: 12px; font-weight: 700; }

.quiz-layout { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 24px; align-items: start; }
.quiz-main { min-width: 0; }
.question-card { position: relative; padding: 28px 30px 24px; border-radius: 23px; background: #fff; border: 1px solid #e0edf5; box-shadow: 0 5px 0 #eaf3f9; }
.question-topline { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
.question-topline > span:first-child { display: flex; align-items: baseline; gap: 8px; color: #658ba4; font-size: var(--fs-meta); letter-spacing: .08em; font-weight: 750; }
.question-topline b { font-size: 23px; color: #3196c4; letter-spacing: 0; }
.question-topline small { font-size: 12px; color: #7a94a7; font-weight: 550; letter-spacing: 0; }
.question-source { font-size: var(--fs-meta); padding: 5px 10px; border-radius: 7px; background: #eff7fc; color: #608aa3; max-width: 100%; }

.question-stem { font-size: clamp(19px, 1.8vw, 23px); font-weight: 700; color: #30566f; line-height: 2; margin-top: 24px; overflow-wrap: anywhere; white-space: pre-line; }
.stem-blank { display: inline-block; padding: 0 8px; min-width: 72px; text-align: center; border-bottom: 2px dashed #79bddc; color: #258dba; line-height: 1.65; }
.stem-blank.filled { background: #eff9fd; border-radius: 6px 6px 0 0; border-bottom-style: solid; font-weight: 800; }
.stem-underline { text-decoration: underline; text-decoration-color: #3196c4; text-decoration-thickness: 2px; text-underline-offset: 5px; }
.stem-star { display: inline-grid; place-items: center; min-width: 30px; padding: 0 6px; margin: 0 2px; border-radius: 6px; background: #fff5dc; border: 1.5px solid #e7be5b; color: #b57c16; font-weight: 850; line-height: 1.5; }
.star-slots-inline { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; vertical-align: middle; margin: 2px 4px; }
.star-slot { display: inline-flex; align-items: center; justify-content: center; gap: 4px; min-width: 68px; min-height: 34px; padding: 2px 10px; border: 0; border-bottom: 2px dashed #79bddc; border-radius: 7px 7px 0 0; background: #f4fbff; color: #2b7ea7; font-size: 16px; font-weight: 750; }
.star-slot.is-star { border-bottom-color: #d69d2c; background: #fff9e8; color: #a76f12; }
.star-slot.is-filled { border-bottom-style: solid; background: #e8f6fd; }
.star-slot.is-star.is-filled { background: #fff1cc; }
.star-slot.is-correct { background: #e7f6ee !important; border-bottom-color: #55a480 !important; color: #2b7a5d !important; }
.star-slot.is-wrong { background: #ffefeb !important; border-bottom-color: #d68877 !important; color: #9c5344 !important; }
.star-helper { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin: 12px 0 14px; padding: 9px 12px; border-radius: 11px; background: #f4f9fd; border: 1px solid #e1eef6; color: #5b7e94; font-size: 12.5px; }
.star-helper button { border: none; background: none; color: #178dc5; font-weight: 750; font-size: 12.5px; padding: 0; }
.star-order-answer { margin-top: 10px; padding: 8px 11px; border-radius: 8px; background: #ffffffc4; color: #2f5b73; font-size: 13px; font-weight: 700; }
.quiz-option.is-placed { border-color: #9ecfe5; background: #f2faff; }
.quiz-option.is-star-picked { border-color: #e4ba5f; background: #fffaf0; }
.question-instruction { color: #7c92a3; font-size: var(--fs-meta); margin: 14px 0 16px; }

.question-options { display: flex; flex-direction: column; gap: 11px; }
.quiz-option { width: 100%; display: flex; text-align: left; align-items: center; gap: 14px; min-height: 56px; padding: 12px 16px; border: 1.5px solid #e4edf4; border-radius: 13px; font-size: 15px; line-height: 1.7; background: #fff; }
.quiz-option > span:nth-child(2) { flex: 1; overflow-wrap: anywhere; }
.quiz-option:not(:disabled):hover { border-color: #87c6e2; background: #f4fbff; box-shadow: 0 4px 10px #5296be0d; transform: translateX(2px); }
.quiz-option:disabled { opacity: 1; cursor: default; }
.option-key { width: 30px; height: 30px; flex: none; display: grid; place-items: center; font-weight: 850; font-size: 12px; color: #6496b3; background: #eef6fc; border-radius: 10px; }
.option-shortcut { color: #7894a7; font-size: var(--fs-meta); flex: none; font-weight: 700; }
.quiz-option.option-correct { background: #eff9f3; border-color: #8ac8ac; color: #347b62; }
.option-correct .option-key { background: #60a987; color: #fff; }
.option-correct .option-shortcut { color: #499978; }
.quiz-option.option-wrong { background: #fff3f0; border-color: #e8b3a7; color: #9c5e51; animation: gentle-shake .35s ease-in-out; }
.option-wrong .option-key { background: #d68f7e; color: #fff; }
.option-wrong .option-shortcut { color: #b97563; }

@keyframes gentle-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-4px); }
  75% { transform: translateX(4px); }
}

.answer-explanation > div { margin-top: 19px; padding: 18px; border-radius: 13px; background: #eff8f2; color: #3f7e65; }
.answer-wrong > div { background: #fff5ef; color: #906a4b; }
.answer-skipped > div { background: #eff7fd; color: #517e9b; }
.answer-explanation strong { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 800; }
.answer-explanation p { margin-top: 9px; font-size: 13px; line-height: 1.85; }
.answer-explanation .translation { display: flex; align-items: baseline; gap: 9px; color: #47687a; background: #ffffffb5; border-radius: 8px; padding: 9px 11px; margin-top: 12px; }
.translation > span { flex: none; font-size: 12px; color: #45809d; background: #e4f1f9; border-radius: 4px; padding: 0 6px; font-weight: 700; }
.answer-explanation .answer-tip { display: flex; align-items: baseline; gap: 6px; font-size: 12.5px; color: #648174; line-height: 1.75; }

.question-navigation { display: flex; justify-content: space-between; align-items: center; gap: 14px; margin-top: 26px; padding-top: 20px; border-top: 1px solid #eaf1f6; }
.question-navigation > span { font-size: var(--fs-meta); font-variant-numeric: tabular-nums; color: #7e94a5; }
.quiz-helper { display: flex; align-items: center; justify-content: space-between; gap: 15px; margin: 16px 4px 20px; color: #7690a2; font-size: var(--fs-meta); flex-wrap: wrap; }
kbd { background: #fff; border: 1px solid #e0ebf2; border-bottom-width: 2px; padding: 1px 5px; border-radius: 4px; font-size: 12px; }

.quiz-summary { padding: 16px 20px; background: #f0f7fc; border: 1px solid #e3eef5; border-radius: 15px; }
.quiz-summary summary { list-style: none; display: flex; gap: 8px; align-items: center; color: #557f98; font-size: 13px; font-weight: 750; }
.quiz-summary summary::-webkit-details-marker { display: none; }
.quiz-summary summary > span { margin-left: auto; font-size: 12px; color: #6a8a9f; font-weight: 500; }
.quiz-summary ul { list-style: disc; padding-left: 18px; margin: 12px 0 0; color: #57788e; font-size: 13px; line-height: 1.85; }
.quiz-summary li { margin: 6px 0; }

.quiz-map-card { background: #fff; border: 1px solid #e0ecf4; border-radius: 19px; padding: 20px 18px; }
.quiz-map-card h2 { display: flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 800; color: #507b95; margin-bottom: 16px; }
.quiz-map-card h2 > span { margin-left: auto; font-size: 12px; font-weight: 500; color: #7e94a5; }
.question-map { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 7px; }
.question-dot { display: grid; place-items: center; min-height: 34px; border-radius: 8px; border: 1px solid #dce9f2; background: #f8fbfe; font-size: 12px; font-weight: 750; color: #6e8da2; font-variant-numeric: tabular-nums; }
.question-dot:hover { border-color: #86c3df; background: #e7f5fd; }
.question-dot.correct { background: #e9f6ef; border-color: #c7e6d5; color: #40876a; }
.question-dot.wrong { background: #fff0eb; border-color: #f0d7cc; color: #b37a62; }
.question-dot.current { outline: 2px solid #61abd0; outline-offset: 1px; color: #2d7ba3; }
.map-legend { display: flex; gap: 13px; justify-content: center; margin: 16px 0 0; color: #6a8699; font-size: 12px; }
.map-legend > span { display: flex; align-items: center; gap: 5px; }
.legend-dot { display: block; width: 8px; height: 8px; border-radius: 2px; }
.legend-dot.correct { background: #84bea0; }
.legend-dot.wrong { background: #e4af99; }
.legend-dot.unanswered { background: #e0ebf4; }
.map-stats { display: flex; justify-content: space-between; gap: 10px; padding: 14px 4px; margin-top: 14px; border-top: 1px solid #e7f0f6; color: #718fa2; font-size: 12px; }
.map-stats b { font-size: 14px; color: #4d86a3; font-weight: 800; margin-left: 3px; }
.quiz-aside-note { padding: 22px 14px 10px; text-align: center; }
.quiz-aside-note p { font-size: 12px; color: #6b889c; line-height: 1.85; margin-top: 8px; }

.review-banner { display: flex; align-items: center; gap: 9px; padding: 12px 16px; border-radius: 12px; background: #e9f5fc; color: #51829e; font-size: 13px; margin-bottom: 18px; flex-wrap: wrap; }
.review-banner > button { margin-left: auto; border: none; background: none; font-weight: 750; color: #178dc5; }

.quiz-result { position: relative; overflow: hidden; max-width: 760px; margin: 16px auto 0; text-align: center; background: #fff; border: 1px solid #e0edf5; border-radius: 27px; padding: 38px 28px 32px; box-shadow: 0 5px 0 #eaf2f8; }
.result-ring { position: relative; width: 168px; height: 168px; margin: 0 auto 22px; }
.result-ring svg { width: 100%; height: 100%; transform: rotate(-90deg); }
.ring-track { fill: none; stroke: #edf5fa; stroke-width: 10; }
.ring-value { fill: none; stroke: #5eb4da; stroke-width: 10; stroke-linecap: round; transition: stroke-dashoffset .9s ease-out; }
.result-ring > div { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.result-ring strong { font-size: 42px; font-weight: 800; color: #2c83ad; letter-spacing: -.04em; line-height: 1.2; }
.result-ring strong > small { font-size: 18px; margin-left: 2px; }
.result-ring > div > span { color: #7393a6; font-size: 12px; }
.quiz-result > h2 { font-size: 25px; font-weight: 800; }
.quiz-result > p { font-size: 13px; color: #738e9f; line-height: 1.8; margin-top: 10px; }
.result-stats { display: grid; grid-template-columns: repeat(4, 1fr); max-width: 440px; margin: 26px auto 22px; background: #f4f9fc; border: 1px solid #e7f1f7; border-radius: 17px; padding: 16px 5px; }
.result-stats > div { display: flex; flex-direction: column; align-items: center; gap: 4px; color: #7797ab; border-right: 1px solid #dcebf4; }
.result-stats > div:last-child { border: none; }
.result-stats strong { font-size: 21px; color: #416f8c; font-weight: 800; }
.result-stats span { font-size: 12px; color: #7390a3; }
.result-actions { display: flex; align-items: center; justify-content: center; gap: 14px; flex-wrap: wrap; margin-top: 16px; }

.modal-backdrop { position: fixed; inset: 0; z-index: 60; background: #1d3c4e52; display: grid; place-items: center; padding: 18px; }
.modal-card { width: 100%; max-width: 440px; background: #fff; border-radius: 22px; padding: 24px; border: 1px solid #dcebf4; box-shadow: 0 20px 50px #15344729; }
.modal-card h3 { font-size: 18px; font-weight: 800; color: #24465b; }
.modal-card p { font-size: 13px; color: #678294; line-height: 1.8; margin-top: 8px; }
.dialog-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
.hidden { display: none !important; }

@media (max-width: 900px) {
  .quiz-layout { grid-template-columns: 1fr; }
  .quiz-aside { display: none; }
  .map-toggle { display: inline-flex; }
}
@media (max-width: 560px) {
  .question-card { padding: 22px 18px 18px; }
  .result-stats { grid-template-columns: repeat(2, 1fr); gap: 14px; }
  .result-stats > div { border-right: none; }
}
</style>
</head>
<body>
<div class="wrap">
  <div class="quiz-heading">
    <div>
      <p class="eyebrow" id="drill-eyebrow"></p>
      <h1 id="drill-title"></h1>
      <p id="drill-subtitle"></p>
    </div>
    <div class="quiz-clock" aria-label="计时">⏱ <span id="clock">00:00</span></div>
  </div>

  <div id="review-banner" class="review-banner hidden">
    <span>正在回看本次挑战，选择不再变更。</span>
    <button type="button" id="btn-back-result">返回成绩单 →</button>
  </div>

  <section id="result-view" class="quiz-result hidden"></section>

  <div id="quiz-view">
    <div class="quiz-progress-row">
      <div class="quiz-progress-track"><div id="progress-fill"></div></div>
      <span>已作答 <strong id="answered-count">0</strong> / <span id="total-count">0</span></span>
      <button type="button" class="map-toggle" id="btn-open-map">选题目录</button>
    </div>

    <div class="quiz-layout">
      <div class="quiz-main">
        <section class="question-card" id="question-card"></section>
        <div class="quiz-helper">
          <span>✓ 答题进度自动保存在本地浏览器</span>
          <span><kbd>1</kbd>–<kbd>4</kbd> 选择 · <kbd>←</kbd> <kbd>→</kbd> 切题</span>
        </div>
        <details class="quiz-summary" open>
          <summary>💡 本次薄弱点小抄 <span>点击展开/收起</span></summary>
          <ul id="summary-list"></ul>
        </details>
      </div>

      <aside class="quiz-aside">
        <section class="quiz-map-card">
          <h2>这次挑战的地图 <span id="map-total"></span></h2>
          <div class="question-map" id="question-map"></div>
          <div class="map-legend">
            <span><i class="legend-dot correct"></i> 答对</span>
            <span><i class="legend-dot wrong"></i> 答错</span>
            <span><i class="legend-dot unanswered"></i> 未答</span>
          </div>
          <div class="map-stats">
            <span>已答 <b id="stat-answered">0</b></span>
            <span>答对 <b id="stat-correct">0</b></span>
            <span>留白 <b id="stat-unanswered">0</b></span>
          </div>
          <button type="button" class="button primary full" id="btn-submit-aside">提交本次挑战</button>
        </section>
        <div class="quiz-aside-note">
          <p>第一次点击选项即锁定并给出解析；没选也可以先点下一题跳过。</p>
          <button type="button" class="button secondary full" style="margin-top:12px" id="btn-restart-aside">重新开始</button>
        </div>
      </aside>
    </div>
  </div>
</div>

<div id="modal-backdrop" class="modal-backdrop hidden" role="dialog" aria-modal="true">
  <div class="modal-card" id="modal-card"></div>
</div>

<script>
const DRILL = ${payloadJson};
const STORAGE_KEY = "tako-jp:local-drill:" + DRILL.id;

function freshState() {
  return {
    answers: Array(DRILL.questions.length).fill(null),
    starPlacements: DRILL.questions.map(() => [null, null, null, null]),
    index: 0,
    startedAt: Date.now(),
    finished: false,
    durationSeconds: 0,
    reviewing: false
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.answers) && parsed.answers.length === DRILL.questions.length) {
        if (!Array.isArray(parsed.starPlacements) || parsed.starPlacements.length !== DRILL.questions.length) {
          parsed.starPlacements = DRILL.questions.map(() => [null, null, null, null]);
        }
        return parsed;
      }
    }
  } catch {}
  return freshState();
}

let state = loadState();
function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

function isQuestionCorrect(q, i) {
  const a = state.answers[i];
  if (a === null) return false;
  if (q.kind === "star-ordering" && Array.isArray(q.starOrder)) {
    const slots = state.starPlacements[i] || [null, null, null, null];
    if (slots.every((x) => x !== null)) {
      return q.starOrder.every((optIdx, slotIdx) => slots[slotIdx] === optIdx);
    }
  }
  return a === q.answer;
}

function fmtTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return m + ":" + s;
}

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderStarSlotsHtml(q, slots, selected) {
  const starIdx = q.starIndex ?? 2;
  const locked = selected !== null || state.finished;
  let out = '<span class="star-slots-inline">';
  for (let s = 0; s < 4; s++) {
    const placedOpt = slots[s];
    const isStar = s === starIdx;
    const isFilled = placedOpt !== null;
    let stateCls = "";
    if (selected !== null && Array.isArray(q.starOrder)) {
      stateCls = placedOpt === q.starOrder[s] ? " is-correct" : " is-wrong";
    }
    const label = isFilled ? esc(q.options[placedOpt]) : (isStar ? "★" : "　");
    out += '<button type="button" class="star-slot' +
      (isStar ? " is-star" : "") +
      (isFilled ? " is-filled" : "") +
      stateCls +
      '" data-slot="' + s + '"' + (locked || !isFilled ? " disabled" : "") + '>' +
      (isStar && isFilled ? "★ " : "") + label +
      '</button>';
  }
  out += '</span>';
  return out;
}

function renderStem(stem, q, selected, slots) {
  let html = esc(stem);
  html = html.replace(/\\[\\[u:(.*?)\\]\\]/g, '<span class="stem-underline">$1</span>');
  if (q.kind === "star-ordering") {
    html = html.replace(/＿\\s*＿\\s*★\\s*＿/, () => renderStarSlotsHtml(q, slots, selected));
    return html;
  }
  html = html.replace(/★/g, '<span class="stem-star">★</span>');
  html = html.replace(/（　+）|＿+/g, () => {
    if (selected !== null) {
      return '<span class="stem-blank filled">' + esc(q.options[q.answer]) + '</span>';
    }
    return '<span class="stem-blank">　　　</span>';
  });
  return html;
}

function renderHeader() {
  document.getElementById("drill-eyebrow").textContent = DRILL.eyebrow || (DRILL.level + " · 错题靶向特训");
  document.getElementById("drill-title").innerHTML = esc(DRILL.title) + "<span>" + esc(DRILL.questions.length + " 题") + "</span>";
  document.getElementById("drill-subtitle").textContent = DRILL.subtitle || "";
  document.getElementById("total-count").textContent = DRILL.questions.length;
  document.getElementById("map-total").textContent = DRILL.questions.length + " 题";
  const ul = document.getElementById("summary-list");
  ul.innerHTML = (DRILL.summary || []).map((t) => "<li>" + esc(t) + "</li>").join("");
}

function renderMap(targetEl) {
  targetEl.innerHTML = DRILL.questions.map((q, i) => {
    const a = state.answers[i];
    const cls = a === null ? "unanswered" : (isQuestionCorrect(q, i) ? "correct" : "wrong");
    const cur = i === state.index ? " current" : "";
    return '<button type="button" class="question-dot ' + cls + cur + '" data-jump="' + i + '">' + (i + 1) + '</button>';
  }).join("");
  targetEl.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.index = Number(btn.getAttribute("data-jump"));
      saveState();
      closeModal();
      render();
    });
  });
}

function renderQuestion() {
  const q = DRILL.questions[state.index];
  const selected = state.answers[state.index];
  const slots = state.starPlacements[state.index] || [null, null, null, null];
  const isStar = q.kind === "star-ordering";
  const starIdx = q.starIndex ?? 2;
  const card = document.getElementById("question-card");
  const numStr = String(state.index + 1).padStart(2, "0");
  const totStr = String(DRILL.questions.length).padStart(2, "0");

  let optionsHtml = q.options.map((opt, pos) => {
    const isCorrect = selected !== null && pos === q.answer;
    const isWrong = selected === pos && pos !== q.answer;
    const placedSlot = isStar ? slots.indexOf(pos) : -1;
    const isInStarSlot = isStar && placedSlot === starIdx;
    const cls = (isCorrect ? " option-correct" : "") +
      (isWrong ? " option-wrong" : "") +
      (placedSlot !== -1 ? " is-placed" : "") +
      (isInStarSlot ? " is-star-picked" : "");
    const keyChar = String.fromCharCode(65 + pos);
    const badge = isCorrect ? "✓" : isWrong ? "✕" : (isInStarSlot ? "★" : placedSlot !== -1 ? ("槽" + (placedSlot + 1)) : String(pos + 1));
    const disabled = (selected !== null || state.finished) ? " disabled" : "";
    return '<button type="button" class="quiz-option' + cls + '" data-opt="' + pos + '"' + disabled + '>' +
      '<span class="option-key">' + keyChar + '</span>' +
      '<span lang="ja">' + esc(opt) + '</span>' +
      '<span class="option-shortcut">' + badge + '</span>' +
      '</button>';
  }).join("");

  let starHelperHtml = "";
  if (isStar && selected === null && !state.finished) {
    const hasAny = slots.some((x) => x !== null);
    starHelperHtml = '<div class="star-helper">' +
      '<span>★ 依次点击下方词块填入 4 个空位（全部填完自动校验；点已填词块可撤回）</span>' +
      (hasAny ? '<button type="button" id="btn-clear-star">清空重排</button>' : '') +
      '</div>';
  }

  let explainHtml = "";
  if (selected !== null || state.reviewing) {
    const ok = isQuestionCorrect(q, state.index);
    const skipped = selected === null;
    const cls = skipped ? "answer-skipped" : (ok ? "answer-correct" : "answer-wrong");
    const title = skipped
      ? "这道题留下了空白 · 正确答案 " + String.fromCharCode(65 + q.answer)
      : (ok ? "✨ 答对啦，就是这样！" : "💡 再靠近答案一点点（★ 正确答案 " + String.fromCharCode(65 + q.answer) + "）");
    let orderHtml = "";
    if (isStar && Array.isArray(q.starOrder)) {
      const seq = q.starOrder.map((optIdx, sIdx) => (sIdx === starIdx ? "★ " : "") + esc(q.options[optIdx])).join(" → ");
      orderHtml = '<div class="star-order-answer">完整正确排序：' + seq + '</div>';
    }
    explainHtml = '<div class="answer-explanation ' + cls + '"><div>' +
      '<strong>' + title + '</strong>' +
      orderHtml +
      '<p>' + esc(q.explain) + '</p>' +
      (q.translation ? '<p class="translation"><span>译</span>' + esc(q.translation) + '</p>' : '') +
      (q.tip ? '<p class="answer-tip">💡 ' + esc(q.tip) + '</p>' : '') +
      '</div></div>';
  }

  const isLast = state.index === DRILL.questions.length - 1;
  const nextLabel = isLast ? (state.reviewing ? "回到成绩单" : "完成挑战") : (selected === null && !state.reviewing ? "先跳过 →" : "下一题 →");

  card.innerHTML =
    '<div class="question-topline">' +
      '<span>QUESTION <b>' + numStr + '</b><small>/ ' + totStr + '</small></span>' +
      '<span class="question-source">' + esc(q.source || "") + '</span>' +
    '</div>' +
    '<h2 class="question-stem" lang="ja">' + renderStem(q.stem, q, selected, slots) + '</h2>' +
    '<p class="question-instruction">' + esc(q.instruction || "选出最适合填入空白处的一项") + '</p>' +
    starHelperHtml +
    '<div class="question-options">' + optionsHtml + '</div>' +
    explainHtml +
    '<div class="question-navigation">' +
      '<button type="button" class="button secondary" id="btn-prev"' + (state.index === 0 ? " disabled" : "") + '>← 上一题</button>' +
      '<span>' + (state.index + 1) + ' / ' + DRILL.questions.length + '</span>' +
      '<button type="button" class="button primary" id="btn-next">' + nextLabel + '</button>' +
    '</div>';

  card.querySelectorAll("[data-opt]").forEach((btn) => {
    btn.addEventListener("click", () => choose(Number(btn.getAttribute("data-opt"))));
  });
  card.querySelectorAll("[data-slot]").forEach((btn) => {
    btn.addEventListener("click", () => removeStarSlot(Number(btn.getAttribute("data-slot"))));
  });
  const clearBtn = document.getElementById("btn-clear-star");
  if (clearBtn) clearBtn.addEventListener("click", clearStarSlots);
  document.getElementById("btn-prev").addEventListener("click", () => move(state.index - 1));
  document.getElementById("btn-next").addEventListener("click", () => {
    if (!isLast) move(state.index + 1);
    else if (state.reviewing) { state.reviewing = false; saveState(); render(); }
    else openConfirmModal();
  });
}

function renderResult() {
  const total = DRILL.questions.length;
  const answered = state.answers.filter((a) => a !== null).length;
  const correct = DRILL.questions.filter((q, i) => isQuestionCorrect(q, i)).length;
  const percent = Math.round((correct / total) * 100);
  const offset = 408.4 * (1 - percent / 100);
  const headline = percent >= 80 ? "薄弱点已经明显加固啦！" : percent >= 50 ? "又读懂了一些，继续保持。" : "把错题拆开看清，就已经是进步。";

  const el = document.getElementById("result-view");
  el.innerHTML =
    '<div class="result-ring"><svg viewBox="0 0 160 160"><circle cx="80" cy="80" r="65" class="ring-track" />' +
    '<circle cx="80" cy="80" r="65" class="ring-value" stroke-dasharray="408.4" stroke-dashoffset="' + offset + '" /></svg>' +
    '<div><strong>' + percent + '<small>%</small></strong><span>本次正确率</span></div></div>' +
    '<h2>' + headline + '</h2>' +
    '<p>建议把仍做错的题回看一遍解析，对照对应语法笔记再巩固一次。</p>' +
    '<div class="result-stats">' +
      '<div><strong>' + correct + '</strong><span>答对</span></div>' +
      '<div><strong>' + (answered - correct) + '</strong><span>待巩固</span></div>' +
      '<div><strong>' + (total - answered) + '</strong><span>留白</span></div>' +
      '<div><strong>' + fmtTime(state.durationSeconds) + '</strong><span>用时</span></div>' +
    '</div>' +
    '<div class="result-actions">' +
      '<button type="button" class="button primary" id="btn-review">回看题目与解析</button>' +
      '<button type="button" class="button secondary" id="btn-restart-result">再挑战一次</button>' +
    '</div>';

  document.getElementById("btn-review").addEventListener("click", () => {
    state.reviewing = true;
    state.index = 0;
    saveState();
    render();
  });
  document.getElementById("btn-restart-result").addEventListener("click", openRestartModal);
}

function choose(opt) {
  if (state.finished || state.answers[state.index] !== null) return;
  const q = DRILL.questions[state.index];
  if (q.kind === "star-ordering") {
    const slots = [...(state.starPlacements[state.index] || [null, null, null, null])];
    const existing = slots.indexOf(opt);
    if (existing !== -1) {
      slots[existing] = null;
    } else {
      const emptyPos = slots.indexOf(null);
      if (emptyPos === -1) return;
      slots[emptyPos] = opt;
    }
    state.starPlacements[state.index] = slots;
    if (slots.every((x) => x !== null)) {
      const starIdx = q.starIndex ?? 2;
      state.answers[state.index] = slots[starIdx];
    }
    saveState();
    render();
    return;
  }
  state.answers[state.index] = opt;
  saveState();
  render();
}

function removeStarSlot(slotIdx) {
  if (state.finished || state.answers[state.index] !== null) return;
  const slots = [...(state.starPlacements[state.index] || [null, null, null, null])];
  if (slots[slotIdx] === null) return;
  slots[slotIdx] = null;
  state.starPlacements[state.index] = slots;
  saveState();
  render();
}

function clearStarSlots() {
  if (state.finished || state.answers[state.index] !== null) return;
  state.starPlacements[state.index] = [null, null, null, null];
  saveState();
  render();
}

function move(pos) {
  state.index = Math.max(0, Math.min(DRILL.questions.length - 1, pos));
  saveState();
  render();
}

function finish() {
  closeModal();
  state.finished = true;
  state.reviewing = false;
  state.durationSeconds = Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000));
  saveState();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function restart() {
  closeModal();
  state = freshState();
  saveState();
  render();
}

function openModal(html) {
  const bd = document.getElementById("modal-backdrop");
  document.getElementById("modal-card").innerHTML = html;
  bd.classList.remove("hidden");
}
function closeModal() {
  document.getElementById("modal-backdrop").classList.add("hidden");
}

function openConfirmModal() {
  const answered = state.answers.filter((a) => a !== null).length;
  const total = DRILL.questions.length;
  openModal(
    '<h3>准备收下这次的小进步？</h3>' +
    '<p>已作答 <b>' + answered + ' / ' + total + '</b> 题。' + (answered < total ? '还有 ' + (total - answered) + ' 题留白，留白按未答对计分。' : '全部题目都已完成！') + '</p>' +
    '<div class="dialog-actions">' +
      '<button type="button" class="button secondary" id="m-cancel">回去看看</button>' +
      '<button type="button" class="button primary" id="m-ok">确认提交</button>' +
    '</div>'
  );
  document.getElementById("m-cancel").addEventListener("click", closeModal);
  document.getElementById("m-ok").addEventListener("click", finish);
}

function openRestartModal() {
  openModal(
    '<h3>重新开启一次挑战？</h3>' +
    '<p>当前页面里的作答记录会清空，重新计时。</p>' +
    '<div class="dialog-actions">' +
      '<button type="button" class="button secondary" id="m-cancel">先留着</button>' +
      '<button type="button" class="button primary" id="m-ok">重新开始</button>' +
    '</div>'
  );
  document.getElementById("m-cancel").addEventListener("click", closeModal);
  document.getElementById("m-ok").addEventListener("click", restart);
}

function openMapModal() {
  openModal(
    '<h3>这次挑战的地图</h3>' +
    '<p>点击题号直接跳转。</p>' +
    '<div class="question-map" id="modal-map" style="margin-top:14px"></div>' +
    '<div class="dialog-actions"><button type="button" class="button secondary" id="m-close">关闭</button></div>'
  );
  renderMap(document.getElementById("modal-map"));
  document.getElementById("m-close").addEventListener("click", closeModal);
}

function render() {
  const total = DRILL.questions.length;
  const answered = state.answers.filter((a) => a !== null).length;
  const correct = DRILL.questions.filter((q, i) => isQuestionCorrect(q, i)).length;

  document.getElementById("answered-count").textContent = answered;
  document.getElementById("progress-fill").style.width = (answered / total * 100) + "%";
  document.getElementById("stat-answered").textContent = answered;
  document.getElementById("stat-correct").textContent = correct;
  document.getElementById("stat-unanswered").textContent = total - answered;
  document.getElementById("btn-submit-aside").classList.toggle("hidden", state.finished);

  const showResult = state.finished && !state.reviewing;
  document.getElementById("result-view").classList.toggle("hidden", !showResult);
  document.getElementById("quiz-view").classList.toggle("hidden", showResult);
  document.getElementById("review-banner").classList.toggle("hidden", !(state.finished && state.reviewing));

  if (showResult) {
    renderResult();
  } else {
    renderQuestion();
    renderMap(document.getElementById("question-map"));
  }
}

document.getElementById("btn-open-map").addEventListener("click", openMapModal);
document.getElementById("btn-submit-aside").addEventListener("click", openConfirmModal);
document.getElementById("btn-restart-aside").addEventListener("click", openRestartModal);
document.getElementById("btn-back-result").addEventListener("click", () => {
  state.reviewing = false;
  saveState();
  render();
});
document.getElementById("modal-backdrop").addEventListener("click", (e) => {
  if (e.target.id === "modal-backdrop") closeModal();
});

window.addEventListener("keydown", (e) => {
  if (!document.getElementById("modal-backdrop").classList.contains("hidden")) return;
  if (state.finished && !state.reviewing) return;
  if (/^[1-4]$/.test(e.key)) { e.preventDefault(); choose(Number(e.key) - 1); }
  if (e.key === "ArrowLeft") { e.preventDefault(); move(state.index - 1); }
  if (e.key === "ArrowRight") { e.preventDefault(); move(state.index + 1); }
});

setInterval(() => {
  const sec = state.finished ? state.durationSeconds : Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000));
  document.getElementById("clock").textContent = fmtTime(sec);
}, 1000);

renderHeader();
render();
</script>
</body>
</html>
`;

mkdirSync(path.dirname(outputPath), { recursive: true });
writeFileSync(outputPath, html.replace(/\r\n/g, "\n"), "utf8");
console.log("Generated:", outputPath);

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
