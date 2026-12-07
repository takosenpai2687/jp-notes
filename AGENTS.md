# AGENTS.md

Project guide for AI coding agents working in `tako-jp` (`jp-notes`).

## Repository Layout

- `notes/raw/<level>/`: Source Markdown grammar notes (N5–N1). A level may group notes into chapter subfolders (N3 does: `notes/raw/n3/<chapter>/<note>.md`); the web app loads them recursively and shows folders as a collapsible tree. Simple diagrams should be inline `<svg>` blocks in the Markdown (no blank lines inside, `currentColor`, no `id`/`style`/`<defs>`; allowed tags are listed in `NOTE_SCHEMA` in `web/src/components/note-reader.tsx`) rather than image files. Pushing changes on `main` automatically syncs compiled `notes/n*.json` to both Aliyun OSS and Cloudflare R2 via `.github/workflows/sync-notes-cdn.yml`.
- `quiz/<level>/`: Structured JLPT grammar quiz JSONs paired with notes by the same relative path (served directly by Netlify).
- `exams/jlpt/<level>/<year>/`: Structured JLPT past-exam `paper.json` + WebP illustrations (source of truth for exam rendering and server-side grading). Listening MP3s are hosted on dual CDN (Aliyun OSS for CN, Cloudflare R2 for overseas) and ignored in git under `web/public/exams/audio/`.
- `exams/answer-keys/<session>/<level>.json`: Unofficial 解答速報 answer keys (e.g. `2026-12/n4.json`) behind the `/estimate` post-exam self-scoring page. Each group stores one option digit per question in `answers` (`?` when the source gives no option number), optional `hints` (answer text users match from memory) and `disputed` (question number → the conflicting option). `status: "pending"` lists a session whose answers are not published yet. Scoring sections and pass marks per level live in `estimateScoring` in `web/src/lib/estimate-models.ts`.
- `raw/`: Read-only archive of original PDFs/MP3s. **Never modify files under `raw/`.**
- `web/`: Next.js 16 (App Router, React 19, TypeScript, Tailwind v4) web application deployed on Netlify with PostgreSQL.

## Skills

- **Generate grammar quizzes from notes**: Follow [`.agents/skills/quiz/SKILL.md`](./.agents/skills/quiz/SKILL.md) whenever the user asks to generate quiz questions, practice, 考题, 出题, or 测试 from `notes/`.

## Verification Commands (`web/`)

- Always use **LF (`\n`)** line endings for all text/source/JSON/Markdown files (enforced by `.gitattributes` and `.editorconfig`).
- Type check: `npm run typecheck`
- Unit tests: `npm test`
- Build: `npm run build`
