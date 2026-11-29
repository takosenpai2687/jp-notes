import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { levels } from "../src/lib/models.ts";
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

// 4. Compiled Exam Paper JSONs (matching /api/exams/[id]): cdn-bundle/exams/papers/<examId>.json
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
const speechDst = path.join(outRoot, "speech");
const sSpeech = dirStats(speechDst);
const totalBytes = sAudio.bytes + sAssets.bytes + sPapers.bytes + sVocab.bytes + sSpeech.bytes;
const totalFiles = sAudio.files + sAssets.files + sPapers.files + sVocab.files + sSpeech.files;

console.log(`[tako-jp] Exported CDN bundle (Aliyun OSS / Cloudflare R2) to: ${outRoot}`);
console.log(`  exams/audio/   : ${String(sAudio.files).padStart(5)} files | ${fmt(sAudio.bytes)}`);
console.log(`  exams/assets/  : ${String(sAssets.files).padStart(5)} files | ${fmt(sAssets.bytes)}`);
console.log(`  exams/papers/  : ${String(sPapers.files).padStart(5)} files | ${fmt(sPapers.bytes)}`);
console.log(`  vocabulary/    : ${String(sVocab.files).padStart(5)} files | ${fmt(sVocab.bytes)}`);
if (sSpeech.files > 0) {
  console.log(`  speech/        : ${String(sSpeech.files).padStart(5)} files | ${fmt(sSpeech.bytes)} (preserved)`);
}
console.log(`  TOTAL          : ${String(totalFiles).padStart(5)} files | ${fmt(totalBytes)}`);
