import { notesPayloadSchema } from "./note-content";
import type { NotesPayload } from "./note-content";
import type { Level } from "./models";

const STORAGE_PREFIX = "tako-jp:notes:v1:";
const cached = new Map<Level, NotesPayload>();
const inFlight = new Map<Level, Promise<NotesPayload>>();

function storageKey(level: Level) {
  return `${STORAGE_PREFIX}${level}`;
}

export function getCachedNotes(level: Level) {
  return cached.get(level);
}

export function getPersistedNotes(level: Level): NotesPayload | undefined {
  const mem = cached.get(level);
  if (mem) return mem;
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(storageKey(level));
    if (!raw) return undefined;
    const parsed = notesPayloadSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || parsed.data.notes.some((note) => note.level !== level)) {
      window.localStorage.removeItem(storageKey(level));
      return undefined;
    }
    cached.set(level, parsed.data);
    return parsed.data;
  } catch {
    return undefined;
  }
}

function persistNotes(level: Level, data: NotesPayload) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(level), JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

async function fetchNotesFromUrl(url: string, level: Level, sameOrigin: boolean): Promise<NotesPayload> {
  const response = await fetch(url, sameOrigin ? { cache: "no-cache", credentials: "same-origin" } : { cache: "no-cache" });
  if (!response.ok) throw new Error(`笔记同步失败（HTTP ${response.status}）。`);
  const result = notesPayloadSchema.safeParse(await response.json());
  if (!result.success) throw new Error(`笔记数据格式无效：${result.error.message}`);
  if (result.data.notes.some((note) => note.level !== level)) throw new Error(`笔记数据等级不匹配：${level}。`);
  return result.data;
}

export function fetchNotes(level: Level, cnCdnBaseUrl?: string) {
  const existing = inFlight.get(level);
  if (existing) return existing;
  const fallbackUrl = `/api/notes/${level}`;
  const cdnUrl = cnCdnBaseUrl ? `${cnCdnBaseUrl.replace(/\/+$/, "")}/notes/${level.toLowerCase()}.json` : undefined;
  const request = (cdnUrl
    ? fetchNotesFromUrl(cdnUrl, level, false).catch(() => fetchNotesFromUrl(fallbackUrl, level, true))
    : fetchNotesFromUrl(fallbackUrl, level, true)
  )
    .then((data) => {
      cached.set(level, data);
      persistNotes(level, data);
      return data;
    })
    .finally(() => { if (inFlight.get(level) === request) inFlight.delete(level); });
  inFlight.set(level, request);
  return request;
}
