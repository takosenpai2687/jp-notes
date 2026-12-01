"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { motion, useReducedMotion } from "motion/react";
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
  const reducedMotion = useReducedMotion();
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
                          <Sparkles size={12} /> {exam.level} · {exam.id.replace(/^[a-z]\d-/, "")}
                        </span>
                        <h2>{exam.title}</h2>
                        <p className="exam-ticket-sub" lang="ja">{exam.subtitle}</p>
                      </div>
                      <div className={`exam-ticket-seal ${stats.bestPassed ? "passed" : stats.count > 0 ? "tried" : ""}`}>
                        <span>{stampLabel}</span>
                        <small>{stats.bestEstimatedTotal !== undefined ? `${stats.bestEstimatedTotal}/180` : `${exam.questionCount}题`}</small>
                      </div>
                    </div>

                    <div className="exam-section-chips">
                      {exam.sections.map((section, sIdx) => (
                        <div key={section.id} className="exam-section-chip">
                          <span className="exam-section-step">{sIdx + 1}</span>
                          <strong>{section.titleZh}</strong>
                          <small>
                            {section.isListening ? <Headphones size={12} /> : <BookOpen size={12} />}
                            {section.durationMinutes}分·{section.questionCount}题
                          </small>
                        </div>
                      ))}
                    </div>

                    {draft && (
                      <div className="exam-draft-banner">
                        <div>
                          <strong>
                            <Play size={14} /> 未交卷进度（{draft.mode === "mock" ? "全真" : "分部"} · {draft.timed ? "限时" : "自由"}）
                          </strong>
                          <span>
                            已答 {draft.answered} 题 · {draft.timed
                              ? draft.remainingSeconds > 0
                                ? `余 ${formatDuration(draft.remainingSeconds)}`
                                : `超时（已用 ${formatDuration(draft.elapsedSeconds)}）`
                              : `已用 ${formatDuration(draft.elapsedSeconds)}`}
                            {" · "}{formatDate(new Date(draft.savedAt).toISOString())}
                          </span>
                        </div>
                        <div className="exam-draft-actions">
                          <Link href={`/exams/${exam.id}`} prefetch={false} className="button primary exam-btn-warm">
                            继续远征 <ArrowRight size={15} />
                          </Link>
                          <button type="button" className="button secondary" onClick={() => discardDraft(exam.id)} title="放弃草稿">
                            <RotateCcw size={14} /> 放弃
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="exam-mode-panel">
                      <div className="exam-controls-inline">
                        <div className="exam-segmented" role="radiogroup" aria-label="考试模式">
                          <button
                            type="button"
                            role="radio"
                            aria-checked={mode === "mock"}
                            className={mode === "mock" ? "selected" : ""}
                            onClick={() => setModes((prev) => ({ ...prev, [exam.id]: "mock" }))}
                            title={`全 ${exam.sections.length} 段连考 · 180分估算 · 支持即选即查`}
                          >
                            {mode === "mock" && (
                              <motion.span
                                layoutId={`exam-mode-pill-${exam.id}`}
                                className="exam-seg-pill"
                                transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 36 }}
                              />
                            )}
                            <span className="exam-seg-label"><Compass size={14} /> 全真连考</span>
                          </button>
                          <button
                            type="button"
                            role="radio"
                            aria-checked={mode === "practice"}
                            className={mode === "practice" ? "selected" : ""}
                            onClick={() => setModes((prev) => ({ ...prev, [exam.id]: "practice" }))}
                            title="任选科目 · 音频支持变速精听与查看原稿"
                          >
                            {mode === "practice" && (
                              <motion.span
                                layoutId={`exam-mode-pill-${exam.id}`}
                                className="exam-seg-pill"
                                transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 36 }}
                              />
                            )}
                            <span className="exam-seg-label"><Layers size={14} /> 分部训练</span>
                          </button>
                        </div>

                        <div className="exam-segmented" role="radiogroup" aria-label="计时方式">
                          <button
                            type="button"
                            role="radio"
                            aria-checked={!timed}
                            className={!timed ? "selected" : ""}
                            onClick={() => setTimedByExam((prev) => ({ ...prev, [exam.id]: false }))}
                            title="自由节奏作答，实时对比参考时长"
                          >
                            {!timed && (
                              <motion.span
                                layoutId={`exam-time-pill-${exam.id}`}
                                className="exam-seg-pill"
                                transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 36 }}
                              />
                            )}
                            <span className="exam-seg-label">{!timed && <Check size={13} />} 不限时</span>
                          </button>
                          <button
                            type="button"
                            role="radio"
                            aria-checked={timed}
                            className={timed ? "selected" : ""}
                            onClick={() => setTimedByExam((prev) => ({ ...prev, [exam.id]: true }))}
                            title={`按 ${exam.year} 考规分段倒计时，超时仅提醒不强制交卷`}
                          >
                            {timed && (
                              <motion.span
                                layoutId={`exam-time-pill-${exam.id}`}
                                className="exam-seg-pill"
                                transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 36 }}
                              />
                            )}
                            <span className="exam-seg-label"><Clock3 size={13} /> 限时 {exam.totalMinutes}分</span>
                          </button>
                        </div>
                      </div>

                      {mode === "practice" && (
                        <div className="exam-practice-picker">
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
                                {active && <Check size={12} />}
                                {section.titleZh} · {section.questionCount}题
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="exam-ticket-stub">
                    <div className="exam-stub-meta">
                      <div className="exam-stub-kpis">
                        <div title="官方总时长">
                          <Clock3 size={13} />
                          <strong>{exam.totalMinutes}分</strong>
                        </div>
                        <div title="总分及格线（满分180）">
                          <Award size={13} />
                          <strong>≥{exam.passTotal}/180</strong>
                        </div>
                        <div title="历史最佳正确率">
                          <Trophy size={13} />
                          <strong>{loading ? "…" : stats.best ? `${stats.best.percent}%` : "—"}</strong>
                        </div>
                      </div>
                      <div className="exam-stub-passmins" title="各科目段单科最低及格线（一票否决）">
                        <ul>
                          {exam.scoringBuckets.map((b) => (
                            <li key={b.id}>
                              <span>{b.labelZh}</span>
                              <b>≥{b.passMin}/{b.max}</b>
                            </li>
                          ))}
                        </ul>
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
