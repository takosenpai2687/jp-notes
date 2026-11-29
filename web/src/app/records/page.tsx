import { Records } from "@/components/records";
import { loadContent } from "@/lib/content";

export const metadata = { title: "学习记录" };

export default function Page() {
  const notes = loadContent().notes.map(({ id, title, level }) => ({ id, title, level }));
  return <Records notes={notes} />;
}
