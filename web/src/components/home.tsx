"use client";

import Link from "next/link";
import { ArrowRight, Check, ChevronRight, Flag, Footprints } from "lucide-react";
import { motion } from "motion/react";
import { useApp } from "./app-provider";
import { Arrival, CloudFriend, IslandArt } from "./ui";
import { formatDate, levelLabels, levels } from "@/lib/models";
import type { Level } from "@/lib/models";

export interface HomeCatalog {
  counts: Record<Level, { notes: number; quizzes: number; exams: number }>;
  quizzes: { id: string; level: Level; title: string; count: number }[];
}

const islands = [
  { kind: "notes", title: "笔记森林", subtitle: "ひとつずつ、わかる。", action: "翻开笔记" },
  { kind: "quiz", title: "语法试炼", subtitle: "ちょっと、チャレンジ。", action: "开始挑战" },
  { kind: "vocabulary", title: "单词花园", subtitle: "ことばの種を、まこう。", action: "探索花园" },
  { kind: "exams", title: "真题远征", subtitle: "いざ、本番の空へ。", action: "开启远征" },
] as const;

export function Home({ catalog }: { catalog: HomeCatalog }) {
  const { preferredLevel: level, setPreferredLevel, progress, loading, user, openAuth } = useApp();
  const quizzes = catalog.quizzes.filter((quiz) => quiz.level === level);
  const levelCounts = catalog.counts[level];
  const completed = new Set(progress.attempts.filter((attempt) => attempt.level === level).map((attempt) => attempt.quizId)).size;
  const latest = progress.attempts[0];
  const nextQuiz = quizzes.find((quiz) => !progress.attempts.some((attempt) => attempt.quizId === quiz.id)) ?? quizzes[0];
  return (
    <div className="home-page">
      <Arrival className="home-heading">
        <div>
          <p className="eyebrow" lang="ja"><span className="sun-dot" /> きょうも、少しずつ。</p>
          <h1>今天，想去哪座<span className="heading-sky">岛</span>？</h1>
        </div>
        <div className="home-cloud"><span className="cloud-note" lang="ja">いっしょに、行こう！</span><CloudFriend /></div>
      </Arrival>
      <Arrival className="voyage-bar" delay={.06}>
        <div className="voyage-label"><span className="route-symbol"><Flag size={18} strokeWidth={1.5} /></span><div><strong>选择你的航线</strong><span>从这里，驶向更大的世界</span></div></div>
        <div className="level-track" aria-label="日语难度">
          {levels.map((item, index) => (
            <button key={item} onClick={() => setPreferredLevel(item)} aria-pressed={item === level}
              className={`level-stop ${item === level ? "selected" : ""}`}>
              {index > 0 && <span className="level-connector" aria-hidden="true" />}
              <span className="level-stop-dot">{item === level ? <Check size={12} /> : null}</span>
              <span>{item}</span>
              <small>{["入门", "基础", "进阶", "熟练", "精通"][index]}</small>
            </button>
          ))}
        </div>
        <div className="voyage-caption"><span>{level}</span><span lang="ja">{levelLabels[level].split(" · ")[0]}</span></div>
      </Arrival>
      <div className="section-line"><h2>四座小岛</h2><span>选一座，开始今天的小冒险</span></div>
      <div className="island-grid">
        {islands.map((island, index) => {
          const count = island.kind === "quiz" ? levelCounts.quizzes : island.kind === "exams" ? levelCounts.exams : levelCounts.notes;
          return (
            <motion.div key={island.kind} initial={{ y: 18 }} animate={{ y: 0 }}
              transition={{ duration: .55, delay: .12 + index * .07, ease: [.22, 1, .36, 1] }}
              whileHover={{ y: -4 }} whileTap={{ scale: .987 }} className={`island-card island-${island.kind}`}>
              <Link href={`/${island.kind}?level=${level}`} prefetch={false} className="island-card-link" aria-label={`${island.title}，${level}`}>
                <div className="island-copy">
                  <h3>{island.title}</h3><p className="island-japanese" lang="ja">{island.subtitle}</p>
                  <div className="island-action"><strong>{island.action} <ArrowRight size={16} strokeWidth={1.5} /></strong>
                    <span>{island.kind === "vocabulary" ? `${level} · 五十音浏览 / 随机抽背` : island.kind === "exams" ? (count > 0 ? `${level} · ${count} 套官方真题` : `${level} · 真题整理中`) : `${level} · ${count} ${island.kind === "quiz" ? "份测验" : "篇笔记"}`}</span></div>
                </div>
                <IslandArt kind={island.kind} />
              </Link>
            </motion.div>
          );
        })}
      </div>
      <Arrival className="home-bottom-grid" delay={.36}>
        <section className="journey-card">
          <div className="card-title-row"><h2><Footprints size={16} strokeWidth={1.5} /> 留下的小小足迹</h2><Link href="/records" prefetch={false}>全部足迹 <ChevronRight size={16} strokeWidth={1.5} /></Link></div>
          <div className="journey-stats">
            <div><strong>{loading ? "—" : completed}<small> / {levelCounts.quizzes}</small></strong><span>{level} 测验已探索</span></div>
            <div><strong>{levelCounts.notes}<small> 篇</small></strong><span>{level} 可读笔记</span></div>
            <div><strong>{loading ? "—" : progress.attempts.length}<small> 次</small></strong><span>累计小小挑战</span></div>
          </div>
          <div className="journey-footnote"><span className="tiny-status" /> {loading ? "正在寻找你的足迹…" : latest ? `最近探索：${latest.title} · ${formatDate(latest.completedAt)}` : "第一步还没留下？今天就是很好的开始。"}</div>
        </section>
        <section className="daily-card">
          <span className="daily-kana" aria-hidden="true" lang="ja">一歩</span>
          <div><span className="daily-label">今日的一小步</span><h2>{nextQuiz ? `试试“${nextQuiz.title}”？` : `${level} 航线还在绘制中`}</h2>
            <p>{nextQuiz ? `${nextQuiz.count} 道小题，给自己一点专注的时间。` : "先去 N5 或 N4 的小岛逛逛吧。"}</p>
            {nextQuiz ? <Link className="text-button" href={`/quiz/${nextQuiz.id}`} prefetch={false}>轻轻出发 <ArrowRight size={16} strokeWidth={1.5} /></Link> :
              <button className="text-button" onClick={() => setPreferredLevel("N5")}>看看 N5 航线 <ArrowRight size={16} strokeWidth={1.5} /></button>}
          </div>
        </section>
      </Arrival>
      {!user && <div className="guest-note"><span>你正在自由探索，学习记录会保存在此浏览器。</span>
        <button onClick={openAuth}>领取学习护照，让足迹有个家 <ArrowRight size={16} strokeWidth={1.5} /></button></div>}
    </div>
  );
}
