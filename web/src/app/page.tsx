import { Home } from "@/components/home";
import type { HomeCatalog } from "@/components/home";
import { getCatalog } from "@/lib/content";
import { levels } from "@/lib/models";
import type { Level } from "@/lib/models";

export const metadata = { title: "首页 · 日语学习的小小世界" };

export default function Page() {
  const full = getCatalog();
  const counts = {} as HomeCatalog["counts"];
  for (const level of levels) {
    counts[level as Level] = {
      notes: full.notes.filter((n) => n.level === level).length,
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
