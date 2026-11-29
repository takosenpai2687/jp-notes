"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { motion } from "motion/react";
import {
  ArrowRight, Award, BookOpen, Check, Clock3, Compass, Headphones,
  Layers, Play, RotateCcw, Sparkles, Ticket, Trophy,
} from "lucide-react";
import { useApp } from "./app-provider";
import { Arrival, CloudFriend, EmptyState } from "./ui";
import { formatDate, formatDuration, levels } from "@/lib/models";
import type { Level } from "@/lib/models";
import { examStats } from "@/lib/exam-models";
import type { ExamMode, ExamSummary } from "@/lib/exam-models";
import { examDraftStorageKey, readStoredExamDraftSummary } from "@/lib/exam-draft";

const subscribe = () => () => {};
const useHydrated = () => useSyncExternalStore(subscribe, () => true, () => false);

export function ExamHub({ level, exams }: { level: Level; exams: ExamSummary[] }) {
  const router = useRouter();
  const { user, progress, loading, setPreferredLevel } = useApp();
  const hydrated = useHydrated();
  const scope = user?.id ?? "guest";
  const levelExams = exams.filter((exam) => exam.level === level);
  const [modes, setModes] = useState<Record<string, ExamMode>>({});
  const [timedByExam, setTimedByExam] = useState<Record<string, boolean>>({});
  const [selectedSections, setSelectedSections] = useState<Record<string, string[]>>({});
  const [draftTick, setDraftTick] = useState(0);

  useEffect(() => {
    setPreferredLevel(level);
  }, [level, setPreferredLevel]);

  function getMode(examId: string): ExamMode {
    return modes[examId] ?? "mock";
  }

  function getTimed(examId: string): boolean {
    return timedByExam[examId] ?? false;
  }

  function getSections(exam: ExamSummary): string[] {
    return selectedSections[exam.id] ?? [exam.sections[0]?.id ?? ""];
  }

  function toggleSection(exam: ExamSummary, sectionId: string) {
    setSelectedSections((prev) => {
      const current = prev[exam.id] ?? [exam.sections[0]?.id ?? ""];
      const next = current.includes(sectionId)
        ? current.length > 1 ? current.filter((id) => id !== sectionId) : current
        : [...current, sectionId];
      return { ...prev, [exam.id]: exam.sections.map((s) => s.id).filter((id) => next.includes(id)) };
    });
  }

  function launchExam(exam: ExamSummary, fresh: boolean) {
    const mode = getMode(exam.id);
    const timed = getTimed(exam.id);
    if (fresh && typeof window !== "undefined") {
      try { localStorage.removeItem(examDraftStorageKey(scope, exam.id)); } catch {}
    }
    const params = new URLSearchParams();
    params.set("mode", mode);
    params.set("timed", timed ? "1" : "0");
    if (mode === "practice") {
      params.set("sections", getSections(exam).join(","));
    }
    if (fresh) params.set("fresh", "1");
    router.push(`/exams/${exam.id}?${params.toString()}`);
  }

  function discardDraft(examId: string) {
    if (typeof window === "undefined") return;
    try { localStorage.removeItem(examDraftStorageKey(scope, examId)); } catch {}
    setDraftTick((t) => t + 1);
  }

  return (
    <div className="exam-hub-page" data-draft-tick={draftTick}>
      <title>{`${level} 真题远征 · tako-jp`}</title>
      <div className="level-tabs" aria-label="选择 JLPT 难度">
        {levels.map((item, index) => (
          <Link
            key={item}
            href={`/exams?level=${item}`}
            className={`level-tab ${level === item ? "selected" : ""}`}
            aria-current={level === item ? "page" : undefined}
          >
            <strong>{item}</strong>
            <span>{["入门", "基础", "进阶", "熟练", "精通"][index]}</span>
            {level === item && <motion.span layoutId="level-exams" className="level-tab-line" />}
          </Link>
        ))}
      </div>

      {levelExams.length === 0 ? (
        <EmptyState
          title={`${level} 真题远征，正在整理行囊`}
          action={
            <div className="exam-empty-actions">
              <Link href="/exams?level=N5" className="button primary">
                先出发 N5 真题 <ArrowRight size={16} />
              </Link>
              <Link href="/exams?level=N4" className="button secondary">
                看看 N4 真题
              </Link>
            </div>
          }
        >
          当前难度暂无可考真题，可以先切换其他 JLPT 难度开始真题远征。
        </EmptyState>
      ) : (
        <>
          <Arrival className="exam-hub-banner">
            <div className="exam-hub-banner-copy">
              <p className="eyebrow"><Ticket size={14} /> JLPT 公式問題集 · {level} 遠征</p>
              <h1>领一张准考证，走进真实的 {level} 考场</h1>
              <p className="muted">
                还原 JLPT 分段计时、涂卡答题卡、★ 排句拼装与听解播放；随时可中途保存进度离开，下次接着考。
              </p>
            </div>
            <div className="exam-hub-mascot">
              <span className="cloud-note">準備はいい？</span>
              <CloudFriend />
            </div>
          </Arrival>

          <div className="exam-ticket-list">
            {levelExams.map((exam, index) => {
              const stats = examStats(progress.examAttempts, exam.id);
              const draft = hydrated ? readStoredExamDraftSummary(scope, exam.id, exam.version) : null;
              const mode = getMode(exam.id);
              const timed = getTimed(exam.id);
              const chosen = getSections(exam);
              const stampLabel = stats.bestPassed ? "合格" : stats.count > 0 ? "挑戦済" : "未踏";

              return (
                <motion.article
                  key={exam.id}
                  initial={{ y: 18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.45, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  className={`exam-ticket-card${stats.bestPassed ? " is-passed" : ""}`}
                >
                  <div className="exam-ticket-main">
                    <div className="exam-ticket-head">
                      <div>
                        <span className="exam-ticket-tag">
                          <Sparkles size={13} /> {exam.level} · {exam.year} 官方样题
                        </span>
                        <h2>{exam.title}</h2>
                        <p className="exam-ticket-sub" lang="ja">{exam.subtitle}</p>
                      </div>
                      <div className={`exam-ticket-seal ${stats.bestPassed ? "passed" : stats.count > 0 ? "tried" : ""}`}>
                        <span>{stampLabel}</span>
                        <small>{stats.bestEstimatedTotal !== undefined ? `${stats.bestEstimatedTotal}/180` : `${exam.questionCount} 题`}</small>
                      </div>
                    </div>

                    <div className="exam-section-chips">
                      {exam.sections.map((section, sIdx) => (
                        <div key={section.id} className="exam-section-chip">
                          <span className="exam-section-step">{sIdx + 1}</span>
                          <div>
                            <strong>{section.titleZh}</strong>
                            <small>
                              {section.isListening ? <Headphones size={12} /> : <BookOpen size={12} />}
                              {" "}{section.durationMinutes} 分钟 · {section.questionCount} 题
                            </small>
                          </div>
                        </div>
                      ))}
                    </div>

                    {draft && (
                      <div className="exam-draft-banner">
                        <div>
                          <strong>
                            <Play size={14} /> 上次远征还未交卷（{draft.mode === "mock" ? "全真远征" : "分部训练"} · {draft.timed ? "官方限时" : "不限时"}）
                          </strong>
                          <span>
                            已涂卡 {draft.answered} 题
                            {draft.timed
                              ? draft.remainingSeconds > 0
                                ? ` · 当前段剩余 ${formatDuration(draft.remainingSeconds)}`
                                : ` · 当前段已超时（已用 ${formatDuration(draft.elapsedSeconds)}）`
                              : ` · 当前段已用 ${formatDuration(draft.elapsedSeconds)}`}
                            {" · "}保存于 {formatDate(new Date(draft.savedAt).toISOString())}
                          </span>
                        </div>
                        <div className="exam-draft-actions">
                          <Link href={`/exams/${exam.id}`} prefetch={false} className="button primary exam-btn-warm">
                            继续上次远征 <ArrowRight size={16} />
                          </Link>
                          <button type="button" className="button secondary" onClick={() => discardDraft(exam.id)}>
                            <RotateCcw size={14} /> 放弃草稿
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="exam-mode-panel">
                      <div className="exam-mode-toggle" role="radiogroup" aria-label="选择考试模式">
                        <button
                          type="button"
                          role="radio"
                          aria-checked={mode === "mock"}
                          className={mode === "mock" ? "selected" : ""}
                          onClick={() => setModes((prev) => ({ ...prev, [exam.id]: "mock" }))}
                        >
                          <Compass size={16} />
                          <div>
                            <strong>全真远征</strong>
                            <small>全 {exam.sections.length} 段连考 · 估算 180 分 · 交卷揭晓</small>
                          </div>
                        </button>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={mode === "practice"}
                          className={mode === "practice" ? "selected" : ""}
                          onClick={() => setModes((prev) => ({ ...prev, [exam.id]: "practice" }))}
                        >
                          <Layers size={16} />
                          <div>
                            <strong>分部训练</strong>
                            <small>任选科目 · 音频可变速精听与查看原稿</small>
                          </div>
                        </button>
                      </div>

                      <div className="exam-timing-bar" role="radiogroup" aria-label="选择计时方式">
                        <span className="exam-timing-label"><Clock3 size={14} /> 计时方式</span>
                        <div className="exam-timing-pills">
                          <button
                            type="button"
                            role="radio"
                            aria-checked={!timed}
                            className={`exam-section-pill${!timed ? " selected" : ""}`}
                            onClick={() => setTimedByExam((prev) => ({ ...prev, [exam.id]: false }))}
                          >
                            {!timed && <Check size={13} />} 不限时（默认）
                          </button>
                          <button
                            type="button"
                            role="radio"
                            aria-checked={timed}
                            className={`exam-section-pill${timed ? " selected" : ""}`}
                            onClick={() => setTimedByExam((prev) => ({ ...prev, [exam.id]: true }))}
                          >
                            {timed && <Check size={13} />} 官方限时（{exam.year} 考规 · {exam.totalMinutes}分）
                          </button>
                        </div>
                        <small className="exam-timing-note">
                          {timed
                            ? `按 ${exam.year} 年 ${exam.level} 官方考规分段倒计时；到时仅温柔提醒超时，绝不强制退出或交卷，可放心作答。`
                            : "自由节奏作答，考场顶栏实时对比「实际用时 / 官方规定时长」，交卷后可查看各段耗时分析。"}
                        </small>
                      </div>

                      {mode === "practice" && (
                        <div className="exam-practice-picker">
                          <span>选择本次要练的科目段：</span>
                          <div>
                            {exam.sections.map((section) => {
                              const active = chosen.includes(section.id);
                              return (
                                <button
                                  key={section.id}
                                  type="button"
                                  onClick={() => toggleSection(exam, section.id)}
                                  className={`exam-section-pill${active ? " selected" : ""}`}
                                  aria-pressed={active}
                                >
                                  {active && <Check size={13} />}
                                  {section.titleZh}（{section.questionCount}题）
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="exam-ticket-stub">
                    <div className="exam-stub-meta">
                      <div>
                        <span>总时长</span>
                        <strong><Clock3 size={14} /> {exam.totalMinutes} 分</strong>
                      </div>
                      <div>
                        <span>总分及格线</span>
                        <strong><Award size={14} /> ≥ {exam.passTotal} / 180</strong>
                      </div>
                      <div className="exam-stub-passmins">
                        <span>单科最低及格线（一票否决）</span>
                        <ul>
                          {exam.scoringBuckets.map((b) => (
                            <li key={b.id}>
                              <span>{b.labelZh}</span>
                              <b>≥ {b.passMin} / {b.max}</b>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <span>历史最佳</span>
                        <strong>
                          <Trophy size={14} />{" "}
                          {loading ? "…" : stats.best ? `${stats.best.percent}%` : "尚未挑战"}
                        </strong>
                      </div>
                    </div>
                    <motion.button
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      className="button primary full exam-btn-warm"
                      onClick={() => launchExam(exam, true)}
                    >
                      <Ticket size={17} />
                      {draft ? "重新撕票开考" : mode === "mock" ? "撕票出发 · 全真开考" : "开始分部训练"}
                    </motion.button>
                    {stats.latest && (
                      <Link
                        href={`/exams/${exam.id}?attempt=${encodeURIComponent(stats.latest.id)}`}
                        prefetch={false}
                        className="button secondary full"
                      >
                        <BookOpen size={15} /> 复盘最近一次（{stats.latest.percent}%）
                      </Link>
                    )}
                    <small className="exam-stub-tip">
                      中途可随时点击「保存并退出」，进度与计时安全留在本机。
                    </small>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
