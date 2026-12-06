---
name: quiz
description: Generate or validate JLPT-style grammar quiz JSONs from notes under notes/raw/ when the user asks for quiz questions, practice, 考题, 出题, 测试, 增量出题, or invokes /quiz.
---

# Quiz

Turn a note (or a batch of notes) under `notes/raw/` into a JLPT-style
multiple-choice quiz, delivered as one JSON file under `quiz/`.
**The JSON is the only artefact — do not build or write any HTML.**

## Incremental vs. Full Mode

- **Incremental mode (default when the user adds new notes)**:
  Run `npm run quiz:validate -- --missing` inside `web/` to list notes under
  `notes/raw/` that do not yet have a paired `quiz/<level>/<filename>.json`.
  Only generate quizzes for those missing notes (or notes explicitly named by
  the user). Never overwrite untouched existing quizzes unless asked.
- **Single-note mode**: Resolve the topic the user named against `notes/raw/**/*.md`.
- **Full rebuild mode**: Only when the user explicitly asks to regenerate all quizzes.

## Workflow

1. **Locate the note.** Resolve the topic against `notes/raw/**/*.md`.
   - Match by keyword in the filename or `#` title (e.g. `动词ば形` → `notes/raw/n4/22.ば形.md`).
   - Derive `level` from the folder (`n5`→`N5`, `n4`→`N4`, `n3`→`N3`, `n2`→`N2`, `n1`→`N1`)
     and `no` from the leading number in the filename (`22.ば形.md` → `no: "22"`).
   - Output path mirrors the note path under `quiz/`:
     `notes/raw/n4/22.ば形.md` → `quiz/n4/22.ば形.json`.
   - Notes may sit in chapter subfolders (N3 does); the quiz path mirrors the full
     relative path, and `no` comes from the note's own filename, not the folder:
     `notes/raw/n3/1. n4语法复习/3. ている.md` → `quiz/n3/1. n4语法复习/3. ている.json` (`no: "3"`).
   - **Never generate a quiz for overview / mind-map stubs**: `0.课程地址.md`,
     `notes/raw/n4/0.N4语法导图.md`, `notes/raw/n3/0.N3语法框架.md` (and its source
     `notes/raw/n3/1. N3语法框架.pdf`). They are rendered as interactive mind maps and
     are already skipped by `quiz:validate -- --missing`.

2. **Read and summarize.** Read the matched note. Extract 4–7 concise one-line
   Chinese knowledge points for `summary` (rules, meanings, connections, and
   fixed patterns taught in the note).

3. **Write JLPT-grade questions from the note's own content.**
   - **真题 / 例题 are mandatory & verbatim.** If the note contains any 真题 or 例题
     that already ships with its own options and answer, include EVERY one of them
     verbatim (same stem, same 4 options in the same order, same answer). Label
     them `真题1`, `真题2`, `例题1`… in `source`.
   - **Note examples come first.** Turn the note's example sentences (例句 / 例)
     into natural JLPT-style blank-fill questions (`＿＿＿`). Keep the rest of the
     sentence faithful to the note (you may strip markdown formatting like `<u>`,
     `**`, inline pinyin/furigana hints that give away the answer, or Chinese
     translation parentheses).
   - **STRICT SINGLE-ANSWER RULE (zero dual-correct options).**
     Every question MUST have **exactly one** grammatically and semantically valid
     answer in real Japanese. **Never** use a synonymous or interchangeable form
     as a distractor:
     - Bad: `暇が＿＿＿、見てください。` with both `あれば` and `あったら` (both are valid!).
     - Bad: `昨日は喫茶店で元カレ＿＿＿会いました。` with both `に` and `と` (both are valid!).
     - Bad: `夏休みに日本＿＿＿行きます。` with both `に` and `へ` (both are valid!).
     - Good distractors are **genuinely wrong in this sentence**: wrong conjugation
       (`ありば`, `行くれば`), wrong connection (`借りるに`, `するば`), or a particle/form
       that breaks the sentence grammar or contradicts the context.
   - **Avoid monotonous single-word answers.** For particle or single-pattern notes
     (e.g. `格助词に`), do NOT make every question have the literal same answer string
     (`"に"`). Mix direct particle blanks with **connected-chunk blanks** (e.g. `借りに`
     testing `ます形去ます＋に`, `のに` testing `～のに使う`, `よければ` testing `いい→よければ`)
     and occasional usage-discrimination questions so learners must actually read the sentence.
   - **Question Count Tier Rule (Hard Cap ≤ 10 for standard notes):**
     - **Light note** (single concept or 1–3 points / few examples, e.g. `形式体言の`, `とき`, `のに`): **4–6 questions** (never pad with off-topic filler).
     - **Standard note** (regular grammar lesson with 4–10 usages or conjugation rules, e.g. `ば形`, `格助词に`, `て形`): **7–10 questions** (hard cap **10**). Pick at most **1 most representative / error-prone example per distinct point** instead of repeating near-identical sentences.
     - **Past-exam collection note (only exception)** (e.g. `16.5.授受动词真题.md` containing many verbatim 真题/例题): preserve 100% of verbatim 真题/例题 even if >10; do not add extra newly-authored questions if verbatim items already reach ≥10.
   - **Conjugation tables: representative, not mechanical spam.** For verb/adjective
     conjugation notes (变形), cover every distinct rule group (一类/二类/三类/い形/な形)
     and every key irregular/exception (e.g. `行く`, `来る`, `する`, `いい`, `ない`)
     within the **7–10 question budget**, preferring short natural sentences over
     mechanical `原形 → ＿＿＿` rows.
   - **Balanced answer positions.** Distribute `answer` (`0`, `1`, `2`, `3`) evenly
     across the quiz. Avoid clustering answers on index `0` or repeating the same
     index 3+ times in a row (except where verbatim 真题/例题 fix the order).
   - **Level-appropriate.** N5 quizzes use N5 vocabulary/grammar; N4 uses N4, etc.
   - **Concise, accurate explanations.**
     - `source`: short label pointing to the note section/example (e.g. `意义①例句`, `相关句型③～さえ～ば`).
     - `explain`: ONE crisp Chinese sentence stating the exact rule/reason why the answer is right (and why key trap is wrong if helpful).
     - `translation`: natural Chinese translation of the complete sentence (with the blank filled).
     - `tip` (optional): ONE short test-taking or memory tip, never contradicting `explain`.

4. **Machine validation (required).** Run inside `web/`:
   ```bash
   npm run quiz:validate -- quiz/<level>/<filename>.json
   ```
   Fix every reported error or warning (schema, duplicate options, missing blank,
   skewed answer distribution, etc.).

5. **Independent self-review / blind review (required).**
   Re-read every question critically (or run a separate reviewer subagent for batch jobs):
   - Substitute each of the 3 distractors into `stem` — confirm NONE of them forms a
     valid, natural Japanese sentence!
   - Confirm `answer` matches `explain` and `translation`.
   - Confirm every 真题 / 例题 from the note was preserved verbatim.

6. **Report.** Give the JSON path(s), question count(s), and validation summary.

## Quiz JSON Schema

```json
{
  "title": "动词ば形",
  "level": "N4",
  "no": "22",
  "subtitle": "基于笔记 notes/raw/n4/22.ば形.md",
  "summary": [
    "ば形主要用于表示假定（如果…）和「一…就…」。"
  ],
  "questions": [
    {
      "stem": "暇が＿＿＿、見てください。",
      "source": "意义①例句",
      "options": ["ありば", "あれば", "あるば", "あらば"],
      "answer": 1,
      "explain": "一类动词「ある」的ば形遵循「う段→え段＋ば」，因此是「あれば」。",
      "translation": "如果有空，请看一下。",
      "tip": "一类动词变ば形：词尾假名变成同行え段再加「ば」。"
    }
  ]
}
```
