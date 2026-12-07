import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getCatalog } from "@/lib/content";
import { isLevel } from "@/lib/models";
import { getLiveNotesForLevel } from "@/lib/notes-cdn";
import { Library } from "./library";
import type { Section } from "./library";

export async function LibraryPage({ section, searchParams }: {
  section: Section; searchParams: Promise<{ level?: string | string[]; note?: string | string[] }>;
}) {
  const { level = "N5", note: noteId } = await searchParams;
  if (typeof level !== "string" || !isLevel(level)) notFound();
  if (section !== "notes") {
    const fullCatalog = getCatalog();
    const levelCatalog = {
      notes: [],
      quizzes: section === "quiz" ? fullCatalog.quizzes.filter((quiz) => quiz.level === level) : [],
    };
    return <Library key={`${section}-${level}`} section={section} level={level} catalog={levelCatalog} />;
  }
  if (noteId !== undefined && typeof noteId !== "string") notFound();
  const liveNotes = await getLiveNotesForLevel(level, await headers());
  const levelCatalog = {
    notes: liveNotes.map(({ id, title, level, no, filename, minutes, excerpt, quizId }) =>
      ({ id, title, level, no, filename, minutes, excerpt, quizId })),
    quizzes: [],
  };
  const selectedId = noteId ?? liveNotes[0]?.id;
  const note = selectedId ? liveNotes.find((item) => item.id === selectedId) : undefined;
  if (selectedId && !note) notFound();
  return <Library key={`notes-${level}`} section="notes" level={level} catalog={levelCatalog}
    selectedNoteId={note?.id} initialNote={note} />;
}
