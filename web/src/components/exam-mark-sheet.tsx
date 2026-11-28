"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Check, Flag, Grid2X2, LogOut, Send, X } from "lucide-react";
import type { ExamSection } from "@/lib/exam-models";

type FilterMode = "all" | "unanswered" | "flagged" | "wrong";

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
}) {
  const [filter, setFilter] = useState<FilterMode>("all");
  const allQuestions = section.groups.flatMap((g) => g.units.flatMap((u) => u.questions));
  const answeredCount = allQuestions.filter((q) => answers[q.key] !== null && answers[q.key] !== undefined).length;
  const flaggedCount = allQuestions.filter((q) => flagged.has(q.key)).length;
  const wrongCount = reviewing
    ? allQuestions.filter((q) => (answers[q.key] ?? null) !== q.answer).length
    : 0;

  function matchesFilter(qKey: string, answer: number) {
    const picked = answers[qKey] ?? null;
    if (filter === "unanswered") return picked === null;
    if (filter === "flagged") return flagged.has(qKey);
    if (filter === "wrong") return picked !== answer;
    return true;
  }

  return (
    <section className="exam-sheet-card" aria-label="涂卡答题卡">
      <div className="exam-sheet-head">
        <h2><Grid2X2 size={16} /> 解答用紙 · 涂卡区</h2>
        <span>{answeredCount} / {allQuestions.length}</span>
      </div>

      <div className="exam-sheet-filters" role="group" aria-label="筛选题目">
        <button type="button" className={filter === "all" ? "selected" : ""} onClick={() => setFilter("all")}>
          全部
        </button>
        {!reviewing && (
          <button type="button" className={filter === "unanswered" ? "selected" : ""} onClick={() => setFilter("unanswered")}>
            未涂 {allQuestions.length - answeredCount}
          </button>
        )}
        <button type="button" className={filter === "flagged" ? "selected" : ""} onClick={() => setFilter("flagged")}>
          存疑 {flaggedCount}
        </button>
        {reviewing && (
          <button type="button" className={filter === "wrong" ? "selected" : ""} onClick={() => setFilter("wrong")}>
            错/空 {wrongCount}
          </button>
        )}
      </div>

      <div className="exam-sheet-scroll">
        {section.groups.map((group) => {
          const qs = group.units.flatMap((u) => u.questions).filter((q) => matchesFilter(q.key, q.answer));
          if (qs.length === 0) return null;
          return (
            <div key={group.id} className="exam-sheet-group">
              <div className="exam-sheet-group-label">
                <span>{group.label}</span>
                <small>{group.titleZh}</small>
              </div>
              <div className="exam-sheet-rows">
                {qs.map((q) => {
                  const picked = answers[q.key] ?? null;
                  const isCurrent = q.key === currentKey;
                  const isFlagged = flagged.has(q.key);
                  const isCorrect = reviewing && picked === q.answer;
                  const isWrong = reviewing && picked !== q.answer;
                  return (
                    <button
                      key={q.key}
                      type="button"
                      onClick={() => onJump(q.key)}
                      className={`exam-sheet-row${isCurrent ? " is-current" : ""}${isCorrect ? " is-correct" : ""}${isWrong ? " is-wrong" : ""}`}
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
                          return (
                            <span
                              key={idx}
                              className={`exam-bubble${marked ? " is-marked" : ""}${rightReveal && !marked ? " is-reveal" : ""}`}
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
                        <span className="exam-sheet-verdict">
                          {isCorrect ? <Check size={13} /> : <X size={13} />}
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
            <button type="button" className="button primary full exam-btn-warm" onClick={onFinishSection} disabled={saving}>
              <Send size={15} /> {finishLabel ?? "提交本场试卷"}
            </button>
          )}
          {onSaveAndExit && (
            <button type="button" className="button secondary full" onClick={onSaveAndExit} disabled={saving}>
              <LogOut size={15} /> 保存进度并退出
            </button>
          )}
        </div>
      )}
    </section>
  );
}
