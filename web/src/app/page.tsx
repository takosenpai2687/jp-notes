import { headers } from "next/headers";
import { Home } from "@/components/home";
import type { HomeCatalog } from "@/components/home";
import { getCatalog } from "@/lib/content";
import { levels } from "@/lib/models";
import type { Level } from "@/lib/models";
import { getLiveAllNotes } from "@/lib/notes-cdn";

export const metadata = { title: "首页 · 日语学习的小小世界" };

export default async function Page() {
  const [full, liveNotes] = await Promise.all([getCatalog(), getLiveAllNotes(await headers())]);
  const counts = {} as HomeCatalog["counts"];
  for (const level of levels) {
    counts[level as Level] = {
      notes: liveNotes.filter((n) => n.level === level).length,
      quizzes: full.quizzes.filter((q) => q.level === level).length,
      exams: (full.exams ?? []).filter((e) => e.level === level).length,
    };
  }
  const homeCatalog: HomeCatalog = {
    counts,
    quizzes: full.quizzes.map(({ id, level, title, count }) => ({ id, level, title, count })),
  };
  return <Home catalog={homeCatalog} />;
}
