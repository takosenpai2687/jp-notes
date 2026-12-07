import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { getCatalog, loadContent } from "../src/lib/content.ts";
import { getLiveNotesDataResponse, getNotesDataResponse } from "../src/lib/notes-data.ts";
import { getLiveNoteById, getLiveNotesForLevel } from "../src/lib/notes-cdn.ts";
import { resolveNoteUrl } from "../src/lib/note-markdown.ts";

test("notes payload is content-addressed and revalidates cached responses", async () => {
  const request = new Request("http://localhost/api/notes/N5");
  const response = getNotesDataResponse(request, "N5");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "public, max-age=0, must-revalidate");
  const etag = response.headers.get("etag");
  assert.ok(etag);
  const payload = await response.json();
  assert.deepEqual(payload.notes, JSON.parse(JSON.stringify(loadContent().notes.filter((note) => note.level === "N5"))));

  const cachedResponse = getNotesDataResponse(new Request(request, { headers: { "If-None-Match": etag } }), "N5");
  assert.equal(cachedResponse.status, 304);
  assert.equal(cachedResponse.headers.get("etag"), etag);

  const staleResponse = getNotesDataResponse(new Request(request, { headers: { "If-None-Match": '"stale"' } }), "N5");
  assert.equal(staleResponse.status, 200);
  assert.equal(staleResponse.headers.get("etag"), etag);

  const note = loadContent().notes[0];
  assert.ok(note);
  assert.equal(resolveNoteUrl(note, "../../../../private.png", getCatalog().notes), "");
  assert.equal(resolveNoteUrl(note, "https://example.com", getCatalog().notes), "https://example.com");
});

test("live notes loader fetches from region CDN in production and netlify.toml skips notes/raw", async () => {
  const netlifyConfig = readFileSync(path.join(process.cwd(), "netlify.toml"), "utf8");
  assert.equal(netlifyConfig.includes("notes/raw')"), false);
  assert.equal(netlifyConfig.includes("':(top)notes/raw'"), false);

  const fakeNotes = [{
    id: "n3-cdnonly00001",
    title: "CDN 新笔记",
    level: "N3" as const,
    no: "99",
    filename: "99.CDN新笔记.md",
    minutes: 1,
    excerpt: "来自 CDN 的新笔记",
    markdown: "# CDN 新笔记\n\n内容",
    links: [],
  }];
  const originalFetch = globalThis.fetch;
  let fetchedUrl = "";
  globalThis.fetch = (async (input: string | URL | Request) => {
    fetchedUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    return new Response(JSON.stringify({ notes: fakeNotes }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  try {
    const notes = await getLiveNotesForLevel(
      "N3",
      new Headers({ "x-nf-geo": JSON.stringify({ country: { code: "JP" } }) }),
      { OVERSEAS_CDN_BASE_URL: "https://cdn.example.com" },
    );
    assert.equal(fetchedUrl, "https://cdn.example.com/notes/n3.json");
    assert.equal(notes.length, 1);
    assert.equal(notes[0]?.id, "n3-cdnonly00001");

    const byId = await getLiveNoteById("n5-localcheck");
    assert.equal(byId, undefined);

    const apiResponse = await getLiveNotesDataResponse(new Request("http://localhost/api/notes/N5"), "N5");
    assert.equal(apiResponse.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
