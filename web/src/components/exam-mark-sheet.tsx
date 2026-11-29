"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Check, Circle, Flag, Grid2X2, LoaderCircle, LogOut, Send, X } from "lucide-react";
import type { ExamSection } from "@/lib/exam-models";

type FilterMode = "all" | "unanswered" | "flagged" | "wrong" | "wrong-only" | "blank-only";

export function ExamMarkSheet({
  section,
  answers,
  flagged,
  currentKey,
  reviewing,
  onJump,
  onSaveAndExit,
  onFinishSection,
  finishLabel,
  saving,
  exiting,
}: {
  section: ExamSection;
  answers: Record<string, number | null>;
  flagged: Set<string>;
  currentKey: string;
  reviewing: boolean;
  onJump: (questionKey: string) => void;
  onSaveAndExit?: () => void;
  onFinishSection?: () => void;
  finishLabel?: string;
  saving?: boolean;
  exiting?: boolean;
}) {
  const [filter, setFilter] = useState<FilterMode>("all");
  const allQuestions = section.groups.flatMap((g) => g.units.flatMap((u) => u.questions));
  const totalCount = allQuestions.length;
  const answeredCount = allQuestions.filter((q) => answers[q.key] !== null && answers[q.key] !== undefined).length;
  const flaggedCount = allQuestions.filter((q) => flagged.has(q.key)).length;
  const correctCount = reviewing
    ? allQuestions.filter((q) => (answers[q.key] ?? null) === q.answer).length
    : 0;
  const blankCount = reviewing
    ? allQuestions.filter((q) => (answers[q.key] ?? null) === null).length
    : totalCount - answeredCount;
  const wrongOnlyCount = reviewing
    ? allQuestions.filter((q) => {
      const p = answers[q.key] ?? null;
      return p !== null && p !== q.answer;
    }).length
    : 0;
  const wrongOrBlankCount = wrongOnlyCount + blankCount;

  function matchesFilter(qKey: string, answer: number) {
    const picked = answers[qKey] ?? null;
    if (filter === "unanswered" || filter === "blank-only") return picked === null;
    if (filter === "flagged") return flagged.has(qKey);
    if (filter === "wrong") return picked !== answer;
    if (filter === "wrong-only") return picked !== null && picked !== answer;
    return true;
  }

  return (
    <section className="exam-sheet-card" aria-label="涂卡答题卡">
      <div className="exam-sheet-head">
        <h2><Grid2X2 size={16} /> {reviewing ? "复盘答题卡" : "解答用紙 · 涂卡区"}</h2>
        <span>{reviewing ? `${correctCount} / ${totalCount} 对` : `${answeredCount} / ${totalCount}`}</span>
      </div>

      {reviewing && totalCount > 0 && (
        <div className="exam-sheet-review-summary">
          <div className="exam-sheet-review-pills">
            <span className="is-right"><Check size={12} /> 对 {correctCount}</span>
            <span className="is-wrong"><X size={12} /> 错 {wrongOnlyCount}</span>
            <span className="is-blank"><Circle size={10} /> 空 {blankCount}</span>
          </div>
          <div className="exam-sheet-review-bar" aria-hidden="true">
            {correctCount > 0 && <i className="seg-right" style={{ width: `${(correctCount / totalCount) * 100}%` }} />}
            {wrongOnlyCount > 0 && <i className="seg-wrong" style={{ width: `${(wrongOnlyCount / totalCount) * 100}%` }} />}
            {blankCount > 0 && <i className="seg-blank" style={{ width: `${(blankCount / totalCount) * 100}%` }} />}
          </div>
        </div>
      )}

      <div className="exam-sheet-filters" role="group" aria-label="筛选题目">
        <button type="button" className={filter === "all" ? "selected" : ""} onClick={() => setFilter("all")}>
          全部
        </button>
        {!reviewing ? (
          <>
            <button type="button" className={filter === "unanswered" ? "selected" : ""} onClick={() => setFilter("unanswered")}>
              未涂 {totalCount - answeredCount}
            </button>
            <button type="button" className={filter === "flagged" ? "selected" : ""} onClick={() => setFilter("flagged")}>
              存疑 {flaggedCount}
            </button>
          </>
        ) : (
          <>
            <button type="button" className={filter === "wrong-only" ? "selected" : ""} onClick={() => setFilter("wrong-only")}>
              错题 {wrongOnlyCount}
            </button>
            <button type="button" className={filter === "blank-only" ? "selected" : ""} onClick={() => setFilter("blank-only")}>
              留白 {blankCount}
            </button>
            <button type="button" className={filter === "wrong" ? "selected" : ""} onClick={() => setFilter("wrong")}>
              错/空 {wrongOrBlankCount}
            </button>
          </>
        )}
      </div>

      <div className="exam-sheet-scroll">
        {section.groups.map((group) => {
          const allGroupQs = group.units.flatMap((u) => u.questions);
          const qs = allGroupQs.filter((q) => matchesFilter(q.key, q.answer));
          if (qs.length === 0) return null;
          const grpCorrect = reviewing
            ? allGroupQs.filter((q) => (answers[q.key] ?? null) === q.answer).length
            : 0;
          return (
            <div key={group.id} className="exam-sheet-group">
              <div className="exam-sheet-group-label">
                <span>{group.label} · {group.titleZh}</span>
                {reviewing ? (
                  <small className={grpCorrect === allGroupQs.length ? "is-perfect" : ""}>
                    {grpCorrect}/{allGroupQs.length}
                  </small>
                ) : (
                  <small>{allGroupQs.length} 题</small>
                )}
              </div>
              <div className="exam-sheet-rows">
                {qs.map((q) => {
                  const picked = answers[q.key] ?? null;
                  const isCurrent = q.key === currentKey;
                  const isFlagged = flagged.has(q.key);
                  const isCorrect = reviewing && picked === q.answer;
                  const isBlank = reviewing && picked === null;
                  const isWrongPick = reviewing && picked !== null && picked !== q.answer;
                  return (
                    <button
                      key={q.key}
                      type="button"
                      onClick={() => onJump(q.key)}
                      className={`exam-sheet-row${isCurrent ? " is-current" : ""}${isCorrect ? " is-correct" : ""}${isWrongPick ? " is-wrong" : ""}${isBlank ? " is-blank" : ""}`}
                      aria-current={isCurrent ? "step" : undefined}
                    >
                      <span className="exam-sheet-qnum">
                        {q.number.replace("ばん", "")}
                        {isFlagged && <Flag size={10} className="exam-sheet-flag" aria-label="已标记存疑" />}
                      </span>
                      <span className="exam-sheet-bubbles" aria-hidden="true">
                        {q.options.map((_, idx) => {
                          const marked = picked === idx;
                          const rightReveal = reviewing && idx === q.answer;
                          const wrongMarked = reviewing && marked && idx !== q.answer;
                          const rightMarked = reviewing && marked && idx === q.answer;
                          return (
                            <span
                              key={idx}
                              className={`exam-bubble${marked ? " is-marked" : ""}${rightReveal && !marked ? " is-reveal" : ""}${wrongMarked ? " is-wrong-pick" : ""}${rightMarked ? " is-right-pick" : ""}`}
                            >
                              {marked && (
                                <motion.i
                                  layoutId={undefined}
                                  initial={{ scale: 0.2, opacity: 0.4 }}
                                  animate={{ scale: 1, opacity: 1 }}
                                  transition={{ type: "spring", stiffness: 420, damping: 24 }}
                                />
                              )}
                              <b>{idx + 1}</b>
                            </span>
                          );
                        })}
                      </span>
                      {reviewing && (
                        <span className="exam-sheet-verdict" title={isCorrect ? "答对" : isBlank ? "留白" : "答错"}>
                          {isCorrect ? <Check size={13} /> : isBlank ? <b className="exam-sheet-blank-tag">空</b> : <X size={13} />}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {!reviewing && (
        <div className="exam-sheet-actions">
          {onFinishSection && (
            <button type="button" className="button primary full exam-btn-warm" onClick={onFinishSection} disabled={saving || exiting}>
              <Send size={15} /> {finishLabel ?? "提交本场试卷"}
            </button>
          )}
          {onSaveAndExit && (
            <button type="button" className="button secondary full" onClick={onSaveAndExit} disabled={saving || exiting}>
              {exiting ? <><LoaderCircle size={15} className="spin" /> 正在返回大厅…</> : <><LogOut size={15} /> 保存进度并退出</>}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
