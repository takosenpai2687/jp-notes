---
name: weakness-drill
description: >-
  Extract JLPT mock-exam wrong questions from exported production progress JSON
  (or exam IDs + question numbers), diagnose weak grammar/vocabulary/reading/listening
  points, and generate targeted same-level, same-type, same-test-point practice
  questions. Use when the user shares exam mistakes, progress JSON, or asks for
  针对错题/薄弱项生成同类同难度练习题.
---

# Weakness Drill

Turn a learner's JLPT mock-exam mistakes from production (`tako-jp`) into a
concise weakness diagnosis and targeted, JLPT-authentic practice questions.

## Step 1: Collect or Accept Mistake Input

Accept any of these three input forms from the user (check `.env.drill` first!):

1. **Zero-touch via `.env.drill` + `browser` subagent (preferred when `.env.drill` exists)**:
   If `.env.drill` exists at the repository root (with `TAKO_PROD_URL`,
   `TAKO_USERNAME`, `TAKO_PASSWORD`), invoke the `browser` subagent to open
   `TAKO_PROD_URL`, sign in via the login UI with `TAKO_USERNAME` / `TAKO_PASSWORD`
   (same-origin browser flow, avoiding CSRF rejections), navigate to `/api/progress`,
   and save/return the JSON so the user needs zero manual steps.

2. **Progress JSON (manual fallback)**:
   Tell the user to run this 1-liner in DevTools Console on the production site
   (works for both logged-in accounts and guest `localStorage`):
   ```js
   copy(JSON.stringify(await fetch('/api/progress').then(r=>r.ok?r.json():JSON.parse(localStorage.getItem('tako-jp:guest:v1')||'{}'))))
   ```
   (Or, if logged in, open `<production-url>/api/progress` in the browser and copy/save the JSON.)
   Then paste the JSON in chat or save it to a local file (e.g. `progress.json`).

2. **Exam ID + question keys/numbers**:
   e.g. `n4-2024-07 错了 v-3, g-5, g-12` or `N4 2021-07 语法第 4、9 题`.

3. **Pasted question text or screenshots**.

## Step 2: Extract Exact Mistake Details

- If the user provided Progress JSON (pasted or file path), save pasted JSON to
  the conversation scratch directory (or read the file) and run:
  ```powershell
  node .agents/skills/weakness-drill/scripts/extract-mistakes.mjs <path-to-json> --level N4
  ```
  Omit `--level` if the user wants all levels, or add `--exam <id>` / `--wrong-only` / `--all` as needed.
- If the user named an exam ID and question numbers/keys, look them up directly in
  `exams/jlpt/<level>/<year>/exam.json`.

## Step 3: Diagnose Weak Points & Link Notes

Group the extracted mistakes by:
1. **Domain & Question Kind** (`vocabulary` 汉字读音/写法/近义/用法, `grammar` 语法填空/`★`排序/完形, `reading` 读解, `listening` 听解).
2. **Core Test Point** (e.g., `授受动词 てあげる/てもらう`, `助词 に/で`, `自他动词`, `假定 ば/たら/なら/と`, `特殊音读/训读`, `敬语`).
3. **Why the user's choice was wrong** (distractor trap analysis: e.g., confused transitive vs. intransitive, misread direction of giving/receiving, wrong conjugation connection).
4. **Matching Notes**: Check `notes/raw/<level>/` (e.g. `notes/raw/n4/`) for related grammar notes and reference them by filename so the learner can review the rule.

## Step 4: Generate Targeted Practice HTML under `drills/<level>/`

Unless the user explicitly asks for Markdown-only chat output, deliver the drill
as a **standalone, offline-capable interactive HTML file** (matching `tako-jp`'s
quiz UI & keyboard shortcuts) under `drills/<level>/<YYYY-MM-DD>-<slug>.html`
(kept outside `web/` so it is never deployed to production, while tracked in Git):

1. For each identified weak point, author **2–4 new practice questions** (aim for
   10–16 total questions per drill file):
   - **Same Level**: Strictly match the target JLPT level (`N5`/`N4`/`N3`/`N2`/`N1`).
   - **Same Question Kind**:
     - `underline-choice`: wrap target in `[[u:...]]` (rendered as underlined text).
     - `blank-choice`: use `＿＿＿` (rendered as dashed blank and auto-filled on answer).
     - `star-ordering`: set `"kind": "star-ordering"`, `"starIndex": 2` (or slot index), and `"starOrder": [i0, i1, i2, i3]` alongside `＿ ＿ ★ ＿` in `stem`, and verify the 4 segments have a **unique** grammatical order. The HTML builder renders 4 interactive slots and only validates once all 4 slots are filled, then displays the full 4-slot correct order.
     - `usage-choice`: 4 natural sentences using `[[u:word]]`.
   - **Strict Single-Answer Rule (zero dual-correct options)**: Every question
     MUST have **exactly one** grammatically and semantically valid answer.
   - **Balanced Answer Positions**: Distribute `answer` (`0`–`3`) evenly.
2. Write the drill JSON to the conversation scratch directory (with `id`, `level`,
   `title`, `subtitle`, `summary[]`, and `questions[]` where each question has
   `stem`, `instruction`, `source`, `options`, `answer`, `explain`, `translation`,
   and optional `tip`).
3. Build the standalone HTML file using:
   ```powershell
   node .agents/skills/weakness-drill/scripts/build-drill-html.mjs <drill.json> drills/<level>/<YYYY-MM-DD>-<slug>.html
   ```
4. Ensure LF (`\n`) line endings on all created files.

## Step 5: Self-Check Before Replying

Before sending the drills, verify every generated question:
1. Substitute each of the 3 distractors into the stem — confirm **none** forms a valid, natural Japanese sentence.
2. For `star-ordering` questions, verify the full 4-piece assembly is unambiguous and that the option matches the `★` slot.
3. Confirm all file links use valid paths in the repo.
