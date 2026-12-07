import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getCatalog } from "@/lib/content";
import { getLiveNoteById, getLiveNotesForLevel } from "@/lib/notes-cdn";
import { Library } from "@/components/library";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const reqHeaders = await headers();
  const note = await getLiveNoteById((await params).id, reqHeaders);
  if (!note) notFound();
  const liveNotes = await getLiveNotesForLevel(note.level, reqHeaders);
  const baseCatalog = getCatalog();
  const catalog = {
    ...baseCatalog,
    notes: liveNotes.map(({ id, title, level, no, filename, minutes, excerpt, quizId }) =>
      ({ id, title, level, no, filename, minutes, excerpt, quizId })),
  };
  return <Library key={`notes-${note.level}`} section="notes" level={note.level} catalog={catalog}
    selectedNoteId={note.id} detail initialNote={note} />;
}
