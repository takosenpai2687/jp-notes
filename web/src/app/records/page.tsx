import { headers } from "next/headers";
import { Records } from "@/components/records";
import { getLiveAllNotes } from "@/lib/notes-cdn";

export const metadata = { title: "学习记录" };

export default async function Page() {
  const liveNotes = await getLiveAllNotes(await headers());
  const notes = liveNotes.map(({ id, title, level }) => ({ id, title, level }));
  return <Records notes={notes} />;
}
