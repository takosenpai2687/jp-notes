import { mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { levels } from "../src/lib/models.ts";
import { getNoteContentRecords } from "../src/lib/content.ts";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const notesDst = path.join(webRoot, "cdn-bundle", "notes");

rmSync(notesDst, { recursive: true, force: true });
mkdirSync(notesDst, { recursive: true });

let totalBytes = 0;
let totalNotes = 0;

for (const level of levels) {
  const notes = getNoteContentRecords(level);
  const outFile = path.join(notesDst, `${level.toLowerCase()}.json`);
  const payload = JSON.stringify({ notes });
  writeFileSync(outFile, payload, "utf8");
  const bytes = statSync(outFile).size;
  totalBytes += bytes;
  totalNotes += notes.length;
  console.log(`[tako-jp] notes/${level.toLowerCase()}.json: ${notes.length} notes (${(bytes / 1024).toFixed(1)} KB)`);
}

console.log(`[tako-jp] Exported ${totalNotes} notes (${(totalBytes / 1024).toFixed(1)} KB total) to ${notesDst}`);
