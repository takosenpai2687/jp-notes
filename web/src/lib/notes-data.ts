import { createHash } from "node:crypto";
import { isLevel } from "./models.ts";
import { getNoteContentRecords } from "./content.ts";
import { getLiveNotesForLevel } from "./notes-cdn.ts";
import type { NoteContent } from "./note-content.ts";

function buildNotesResponse(request: Request, notes: NoteContent[]): Response {
  const payload = JSON.stringify({ notes });
  const etag = `"${createHash("sha256").update(payload).digest("hex")}"`;
  const headers = {
    "Cache-Control": "public, max-age=0, must-revalidate",
    "Content-Type": "application/json; charset=utf-8",
    "ETag": etag,
    "X-Content-Type-Options": "nosniff",
  };
  const validators = request.headers.get("if-none-match")?.split(",").map((value) => value.trim()) ?? [];
  if (validators.includes("*") || validators.includes(etag) || validators.includes(`W/${etag}`)) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(payload, { headers });
}

function invalidLevelResponse() {
  return new Response(JSON.stringify({ error: "笔记等级不正确。" }), {
    status: 404,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function getNotesDataResponse(request: Request, requestedLevel?: string) {
  const params = new URL(request.url).searchParams;
  if ([...params].length !== 0 || !requestedLevel || !isLevel(requestedLevel)) {
    return invalidLevelResponse();
  }
  return buildNotesResponse(request, getNoteContentRecords(requestedLevel));
}

export async function getLiveNotesDataResponse(request: Request, requestedLevel?: string) {
  const params = new URL(request.url).searchParams;
  if ([...params].length !== 0 || !requestedLevel || !isLevel(requestedLevel)) {
    return invalidLevelResponse();
  }
  const notes = await getLiveNotesForLevel(requestedLevel, request.headers);
  return buildNotesResponse(request, notes);
}
