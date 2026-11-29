import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { levels } from "../src/lib/models.ts";
import { getNoteContentRecords } from "../src/lib/content.ts";
import { loadExams } from "../src/lib/exams.ts";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = path.resolve(webRoot, "..");
const outRoot = path.join(webRoot, "cdn-bundle");

mkdirSync(outRoot, { recursive: true });
for (const sub of ["exams", "vocabulary", "notes"]) {
  const target = path.join(outRoot, sub);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
}

function dirStats(dir) {
  if (!existsSync(dir)) return { files: 0, bytes: 0 };
  let files = 0;
  let bytes = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const cur = stack.pop();
    for (const entry of readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile()) {
        files += 1;
        bytes += statSync(full).size;
      }
    }
  }
  return { files, bytes };
}

// 1. Exam listening audio: web/public/exams/audio -> cdn-bundle/exams/audio
const audioSrc = path.join(webRoot, "public", "exams", "audio");
const audioDst = path.join(outRoot, "exams", "audio");
if (existsSync(audioSrc)) {
  cpSync(audioSrc, audioDst, { recursive: true });
}

// 2. Exam illustrations (WebP): exams/jlpt/<level>/<year>/assets/*.webp -> cdn-bundle/exams/assets/<level>/<year>/*.webp
const examsSrc = path.join(repoRoot, "exams", "jlpt");
const examAssetsDst = path.join(outRoot, "exams", "assets");
mkdirSync(examAssetsDst, { recursive: true });
if (existsSync(examsSrc)) {
  for (const levelEntry of readdirSync(examsSrc, { withFileTypes: true })) {
    if (!levelEntry.isDirectory()) continue;
    const levelDir = path.join(examsSrc, levelEntry.name);
    for (const yearEntry of readdirSync(levelDir, { withFileTypes: true })) {
      if (!yearEntry.isDirectory()) continue;
      const assetsSrc = path.join(levelDir, yearEntry.name, "assets");
      if (!existsSync(assetsSrc)) continue;
      const target = path.join(examAssetsDst, levelEntry.name.toLowerCase(), yearEntry.name);
      mkdirSync(target, { recursive: true });
      cpSync(assetsSrc, target, {
        recursive: true,
        filter: (file) => statSync(file).isDirectory() || /\.webp$/i.test(file),
      });
    }
  }
}

// 3. Vocabulary JSON: web/data/vocabulary/n*.json -> cdn-bundle/vocabulary/n*.json
const vocabSrc = path.join(webRoot, "data", "vocabulary");
const vocabDst = path.join(outRoot, "vocabulary");
mkdirSync(vocabDst, { recursive: true });
for (const level of levels) {
  const name = `${level.toLowerCase()}.json`;
  const srcFile = path.join(vocabSrc, name);
  if (existsSync(srcFile)) {
    cpSync(srcFile, path.join(vocabDst, name));
  }
}

// 4. Compiled Notes JSON: getNoteContentRecords(level) -> cdn-bundle/notes/n*.json
const notesDst = path.join(outRoot, "notes");
mkdirSync(notesDst, { recursive: true });
for (const level of levels) {
  const payload = JSON.stringify({ notes: getNoteContentRecords(level) });
  writeFileSync(path.join(notesDst, `${level.toLowerCase()}.json`), payload, "utf8");
}

// 5. Compiled Exam Paper JSONs (matching /api/exams/[id]): cdn-bundle/exams/papers/<examId>.json
const papersDst = path.join(outRoot, "exams", "papers");
mkdirSync(papersDst, { recursive: true });
for (const paper of loadExams()) {
  writeFileSync(path.join(papersDst, `${paper.id}.json`), JSON.stringify({ exam: paper }), "utf8");
}

const fmt = (bytes) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
const sAudio = dirStats(audioDst);
const sAssets = dirStats(examAssetsDst);
const sPapers = dirStats(papersDst);
const sVocab = dirStats(vocabDst);
const sNotes = dirStats(notesDst);
const speechDst = path.join(outRoot, "speech");
const sSpeech = dirStats(speechDst);
const totalBytes = sAudio.bytes + sAssets.bytes + sPapers.bytes + sVocab.bytes + sNotes.bytes + sSpeech.bytes;
const totalFiles = sAudio.files + sAssets.files + sPapers.files + sVocab.files + sNotes.files + sSpeech.files;

console.log(`[tako-jp] Exported Aliyun OSS/CDN bundle to: ${outRoot}`);
console.log(`  exams/audio/   : ${String(sAudio.files).padStart(5)} files | ${fmt(sAudio.bytes)}`);
console.log(`  exams/assets/  : ${String(sAssets.files).padStart(5)} files | ${fmt(sAssets.bytes)}`);
console.log(`  exams/papers/  : ${String(sPapers.files).padStart(5)} files | ${fmt(sPapers.bytes)}`);
console.log(`  vocabulary/    : ${String(sVocab.files).padStart(5)} files | ${fmt(sVocab.bytes)}`);
console.log(`  notes/         : ${String(sNotes.files).padStart(5)} files | ${fmt(sNotes.bytes)}`);
if (sSpeech.files > 0) {
  console.log(`  speech/        : ${String(sSpeech.files).padStart(5)} files | ${fmt(sSpeech.bytes)} (preserved)`);
}
console.log(`  TOTAL          : ${String(totalFiles).padStart(5)} files | ${fmt(totalBytes)}`);
