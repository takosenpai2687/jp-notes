import { getNoteContentRecords } from "./content.ts";
import { resolveCdnBaseUrlForHeaders } from "./exam-models.ts";
import { isLevel, levels } from "./models.ts";
import type { Level } from "./models.ts";
import { notesPayloadSchema } from "./note-content.ts";
import type { NoteContent } from "./note-content.ts";

const CACHE_TTL_MS = 30_000;
const FETCH_TIMEOUT_MS = 4_000;

function normalizeBase(value?: string): string | undefined {
  const trimmed = value?.trim().replace(/\/+$/, "");
  return trimmed || undefined;
}

type CacheEntry = { notes: NoteContent[]; expiresAt: number };
const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<NoteContent[]>>();

async function fetchCdnLevel(baseUrl: string, level: Level): Promise<NoteContent[]> {
  const url = `${baseUrl.replace(/\/+$/, "")}/notes/${level.toLowerCase()}.json`;
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`CDN notes fetch failed (${response.status}) for ${url}`);
  }
  const parsed = notesPayloadSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error(`Invalid CDN notes payload for ${level}: ${parsed.error.message}`);
  }
  if (parsed.data.notes.some((note) => note.level !== level)) {
    throw new Error(`CDN notes level mismatch for ${level}`);
  }
  return parsed.data.notes;
}

function candidateCdnBases(
  primaryBase: string,
  env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {},
): string[] {
  const cnRoot = normalizeBase(env.CN_CDN_BASE_URL ?? env.NEXT_PUBLIC_CN_CDN_BASE_URL);
  const overseasRoot = normalizeBase(env.OVERSEAS_CDN_BASE_URL ?? env.NEXT_PUBLIC_OVERSEAS_CDN_BASE_URL);
  const candidates = [primaryBase, overseasRoot, cnRoot].filter((v): v is string => Boolean(v));
  return [...new Set(candidates)];
}

/**
 * Load notes for a level from the region-matched CDN in production, with a short
 * in-memory TTL cache and fallback to the other CDN or local packaged files.
 * In local dev / tests (where `resolveCdnBaseUrlForHeaders` returns `undefined`),
 * reads directly from local `notes/raw/`.
 */
export async function getLiveNotesForLevel(
  level: Level,
  reqHeaders?: { get(name: string): string | null },
  env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {},
): Promise<NoteContent[]> {
  const primaryBase = reqHeaders ? resolveCdnBaseUrlForHeaders(reqHeaders, env) : undefined;
  if (!primaryBase) {
    return getNoteContentRecords(level);
  }

  const cacheKey = `${primaryBase}:${level}`;
  const now = Date.now();
  const hit = cache.get(cacheKey);
  if (hit && hit.expiresAt > now) {
    return hit.notes;
  }

  const pending = inFlight.get(cacheKey);
  if (pending) return pending;

  const task = (async () => {
    for (const base of candidateCdnBases(primaryBase, env)) {
      try {
        const notes = await fetchCdnLevel(base, level);
        cache.set(cacheKey, { notes, expiresAt: Date.now() + CACHE_TTL_MS });
        return notes;
      } catch {
        // Try next CDN or local fallback.
      }
    }
    return getNoteContentRecords(level);
  })().finally(() => {
    if (inFlight.get(cacheKey) === task) inFlight.delete(cacheKey);
  });

  inFlight.set(cacheKey, task);
  return task;
}

/** Load all N5-N1 notes from live CDN (or local files in dev). */
export async function getLiveAllNotes(
  reqHeaders?: { get(name: string): string | null },
): Promise<NoteContent[]> {
  const perLevel = await Promise.all(levels.map((level) => getLiveNotesForLevel(level, reqHeaders)));
  return perLevel.flat();
}

/** Find a single note by ID from live CDN (or local files in dev). */
export async function getLiveNoteById(
  id: string,
  reqHeaders?: { get(name: string): string | null },
): Promise<NoteContent | undefined> {
  const prefix = id.slice(0, 2).toUpperCase();
  if (isLevel(prefix)) {
    const notes = await getLiveNotesForLevel(prefix, reqHeaders);
    return notes.find((note) => note.id === id);
  }
  const all = await getLiveAllNotes(reqHeaders);
  return all.find((note) => note.id === id);
}
