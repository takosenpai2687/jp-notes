"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { toPng } from "html-to-image";
import {
  ArrowLeft, ArrowRight, BookOpen, Check, Clock3, Download,
  LoaderCircle, RotateCcw, Sparkles,
} from "lucide-react";
import { formatDate, formatDuration } from "@/lib/models";
import { examDomainLabels } from "@/lib/exam-models";
import type { ExamAttempt, ExamDomain, ExamPaper } from "@/lib/exam-models";
import { CloudFriend } from "./ui";

export function ExamResultReport({
  paper,
  attempt,
  saving,
  saved,
  saveError,
  isLoggedIn,
  isHistoricalReview = false,
  onRetrySave,
  onReview,
  onRestart,
}: {
  paper: ExamPaper;
  attempt: ExamAttempt;
  saving: boolean;
  saved: boolean;
  saveError: string;
  isLoggedIn: boolean;
  isHistoricalReview?: boolean;
  onRetrySave: () => void;
  onReview: (onlyWrong: boolean) => void;
  onRestart: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);

  const est = attempt.estimatedScore;
  const stampText = est
    ? est.passed ? "合格見込み" : "あと一歩"
    : attempt.percent >= 75 ? "好調！" : "遠征完了";
  const stampTone = est
    ? est.passed ? "passed" : "almost"
    : attempt.percent >= 75 ? "passed" : "almost";

  const activeSections = paper.sections.filter((s) => attempt.sectionIds.includes(s.id));
  const totalOfficialMin = activeSections.reduce((s, x) => s + x.durationMinutes, 0);
  const totalSectionActualSec = Math.max(
    1,
    activeSections.reduce((s, x) => s + (attempt.sectionDurations[x.id] ?? 0), 0),
  );
  const wrongCount = attempt.answered - attempt.correct;
  const blankCount = attempt.total - attempt.answered;

  const mondaiBreakdown = activeSections.flatMap((section) =>
    section.groups.map((group) => {
      const qs = group.units.flatMap((u) => u.questions);
      const ok = qs.filter((q) => attempt.answers[q.key] === q.answer).length;
      return {
        id: `${section.id}-${group.id}`,
        section: section.titleZh,
        label: group.label,
        titleZh: group.titleZh,
        correct: ok,
        total: qs.length,
        percent: qs.length > 0 ? Math.round((ok / qs.length) * 100) : 0,
      };
    }),
  );

  async function downloadPostcard() {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, backgroundColor: "#fffdf8" });
      const link = document.createElement("a");
      link.download = `tako-jp-${paper.id}-${attempt.completedAt.slice(0, 10)}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      // ignore export failure silently
    } finally {
      setExporting(false);
    }
  }

  const domains = (["vocabulary", "grammar", "reading", "listening"] as ExamDomain[])
    .filter((d) => attempt.domainStats[d].total > 0);

  const headlineText = est
    ? est.passed
      ? "总分与各单科均已达官方合格线"
      : est.total >= est.passTotal
        ? "总分已达标，但有单科未达最低基准分"
        : "距离官方合格线只差一步，复盘弱项后更稳"
    : attempt.percent >= 80
      ? "本次分部训练表现稳健，正确率出色"
      : "每一次认真模考，都是实力的刻度";

  return (
    <motion.section
      className="exam-result-wrap"
      initial={reducedMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32 }}
    >
      {/* Official-style Japanese JLPT Score Notice */}
      <div ref={cardRef} className="exam-result-card">
        <div className="exam-cert-inner">
          <header className="exam-cert-header">
            <div className="exam-cert-title-col">
              <div className="exam-cert-kicker">
                <span className="exam-cert-doc-ja" lang="ja">日本語能力試験 · 模擬成績通知書</span>
                <span className="exam-cert-meta-tag">
                  {isHistoricalReview ? `历史复盘 · ${formatDate(attempt.completedAt)}` : "おつかれさまでした"}
                </span>
              </div>
              <div className="exam-cert-exam-line">
                <span className="exam-cert-level">{paper.level}</span>
                <h1>{attempt.title}</h1>
                <span className="exam-cert-mode">{attempt.mode === "mock" ? "全真连考" : "分部训练"}</span>
              </div>
              <p className="exam-cert-verdict">{headlineText}</p>
            </div>

            <div className="exam-cert-stamp-col">
              <div className="exam-cert-mascot-mini" aria-hidden="true">
                <CloudFriend />
              </div>
              <motion.div
                className={`exam-result-stamp ${stampTone}`}
                initial={reducedMotion ? { opacity: 1, rotate: 9 } : { scale: 1.9, opacity: 0, rotate: -14 }}
                animate={{ scale: 1, opacity: 1, rotate: 9 }}
                transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.2 }}
              >
                <strong>{stampText}</strong>
                <small>{paper.level} · {paper.year}</small>
              </motion.div>
            </div>
          </header>

          {/* Primary Score Ledger Row */}
          <div className="exam-cert-ledger">
            <div className="exam-cert-hero-score">
              {est ? (
                <>
                  <span className="exam-cert-label">参考估算总分</span>
                  <div className="exam-cert-big-num">
                    <strong>{est.total}</strong>
                    <span className="exam-cert-denom">/ 180</span>
                  </div>
                  <span className="exam-cert-sub">
                    总分及格线 ≥ {est.passTotal} · 综合正确率 <b>{attempt.percent}%</b>
                  </span>
                </>
              ) : (
                <>
                  <span className="exam-cert-label">综合正确率</span>
                  <div className="exam-cert-big-num">
                    <strong>{attempt.percent}</strong>
                    <span className="exam-cert-denom">%</span>
                  </div>
                  <span className="exam-cert-sub">
                    答对 <b>{attempt.correct}</b> / {attempt.total} 题
                  </span>
                </>
              )}
            </div>

            <dl className="exam-cert-metrics">
              <div>
                <dt>答对</dt>
                <dd className="is-good">{attempt.correct}<span>题</span></dd>
              </div>
              <div>
                <dt>答错</dt>
                <dd className={wrongCount > 0 ? "is-bad" : ""}>{wrongCount}<span>题</span></dd>
              </div>
              <div>
                <dt>留白</dt>
                <dd>{blankCount}<span>题</span></dd>
              </div>
              <div>
                <dt>总用时</dt>
                <dd>{formatDuration(attempt.durationSeconds)}</dd>
              </div>
            </dl>
          </div>

          {/* Official Scoring Buckets (Hairline Table) */}
          {est && (
            <div className="exam-cert-section">
              <div className="exam-cert-section-head">
                <span className="exam-cert-label">得点区分別成績（单项基准分校验）</span>
                <span className="exam-cert-pass-note">
                  须同时满足：{est.buckets.map((b) => `${b.labelZh} ≥ ${b.passMin}`).join(" · ")}
                </span>
              </div>
              <div className="exam-buckets-ledger">
                {est.buckets.map((bucket) => {
                  const pct = Math.min(100, (bucket.score / bucket.max) * 100);
                  const minPct = (bucket.passMin / bucket.max) * 100;
                  return (
                    <div key={bucket.id} className={`exam-bucket-row${bucket.passed ? " is-pass" : " is-fail"}`}>
                      <div className="exam-bucket-meta">
                        <strong>{bucket.labelZh}</strong>
                        <span className="exam-bucket-status">
                          {bucket.passed ? "✓ 达标" : "✗ 未达基准"}
                        </span>
                      </div>
                      <div className="exam-bucket-meter-wrap">
                        <div className="exam-bucket-bar">
                          <div className="exam-bucket-fill" style={{ width: `${pct}%` }} />
                          <span
                            className="exam-bucket-line"
                            style={{ left: `${minPct}%` }}
                            title={`单项基准分 ${bucket.passMin}`}
                          />
                        </div>
                      </div>
                      <div className="exam-bucket-score">
                        <strong>{bucket.score}</strong>
                        <small>/ {bucket.max}（基准 {bucket.passMin}）</small>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Domain Breakdown Strip (Hairline Columns) */}
          <div className="exam-cert-domains">
            {domains.map((domain) => {
              const st = attempt.domainStats[domain];
              const pct = Math.round((st.correct / st.total) * 100);
              return (
                <div key={domain} className="exam-cert-domain-cell">
                  <span className="exam-cert-domain-name">{examDomainLabels[domain]}</span>
                  <div className="exam-cert-domain-val">
                    <strong>{st.correct}<small>/{st.total}</small></strong>
                    <span className={`exam-cert-domain-pct ${pct >= 75 ? "is-good" : pct >= 55 ? "is-mid" : "is-low"}`}>
                      {pct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {est && (
            <p className="exam-cert-footnote">
              ※ 参考估算分按各评分域正确率等比换算，仅供考前摸底参考，非 JLPT 官方 IRT 尺度分。
            </p>
          )}
        </div>
      </div>

      {/* Save Status & Error */}
      {!isHistoricalReview && (saving || saved) && (
        <div className="result-save" role="status">
          {saving ? (
            <><LoaderCircle size={15} className="spin" /> 正在保存本次真题远征足迹…</>
          ) : (
            <><Check size={15} /> {isLoggedIn ? "本次远征成绩已同步到你的账号" : "本次远征成绩已保存在此浏览器"}</>
          )}
        </div>
      )}
      {!isHistoricalReview && saveError && (
        <div className="save-error" role="alert">
          <p>{saveError}</p>
          <button type="button" className="button secondary" onClick={onRetrySave} disabled={saving}>重试保存</button>
        </div>
      )}

      {/* Split Action Bar */}
      <div className="exam-result-actions">
        <div className="exam-result-actions-primary">
          <button type="button" className="button primary exam-btn-warm" onClick={() => onReview(false)}>
            <BookOpen size={16} /> 全卷复盘与答题卡
          </button>
          {attempt.correct < attempt.total && (
            <button type="button" className="button secondary exam-btn-wrong" onClick={() => onReview(true)}>
              <Sparkles size={15} /> 只看错题与留白（{attempt.total - attempt.correct} 题）
            </button>
          )}
        </div>
        <div className="exam-result-actions-util">
          <button type="button" className="exam-util-btn" onClick={() => void downloadPostcard()} disabled={exporting}>
            <Download size={14} /> {exporting ? "生成中…" : "保存成绩明信片"}
          </button>
          <button type="button" className="exam-util-btn" onClick={onRestart} disabled={saving}>
            <RotateCcw size={14} /> 重新挑战
          </button>
          {isHistoricalReview && (
            <Link href="/records" prefetch={false} className="exam-util-btn">
              <ArrowLeft size={14} /> 返回学习足迹
            </Link>
          )}
        </div>
      </div>

      {/* Per-section Pacing Ledger */}
      <section className="exam-report-panel">
        <div className="exam-panel-head">
          <h3><Clock3 size={15} /> 各科目段用时对比<span>（{paper.year} 年 {paper.level} 官方考规）</span></h3>
          <span className="exam-panel-summary">
            总用时 <b>{formatDuration(attempt.durationSeconds)}</b> / 规定 {totalOfficialMin} 分钟
          </span>
        </div>

        <div className="exam-pacing-timeline" aria-hidden="true">
          {activeSections.map((sec, idx) => {
            const actualSec = attempt.sectionDurations[sec.id] ?? 0;
            const officialSec = sec.durationMinutes * 60;
            const share = Math.max(8, (actualSec / totalSectionActualSec) * 100);
            const over = actualSec > officialSec;
            return (
              <span
                key={sec.id}
                className={`exam-pacing-seg seg-${idx % 3}${over ? " is-over" : ""}`}
                style={{ flexGrow: share }}
                title={`${sec.titleZh}：${formatDuration(actualSec)}`}
              />
            );
          })}
        </div>

        <div className="exam-pacing-ledger">
          {activeSections.map((sec) => {
            const actualSec = attempt.sectionDurations[sec.id] ?? 0;
            const officialSec = sec.durationMinutes * 60;
            const diffSec = actualSec - officialSec;
            const statusClass = diffSec > 0 ? "is-over" : "is-within";
            const statusText = diffSec > 0
              ? `超出 ${formatDuration(diffSec)}`
              : diffSec === 0
                ? "刚好按时"
                : `充裕 ${formatDuration(Math.abs(diffSec))}`;
            return (
              <div key={sec.id} className={`exam-pacing-col ${statusClass}`}>
                <div className="exam-pacing-col-top">
                  <strong>{sec.titleZh}</strong>
                  <span className="exam-pacing-badge">{statusText}</span>
                </div>
                <div className="exam-pacing-col-nums">
                  <b>{formatDuration(actualSec)}</b>
                  <small>/ 规定 {sec.durationMinutes} 分钟</small>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Per-mondai Diagnosis Ledger */}
      <section className="exam-report-panel">
        <div className="exam-panel-head">
          <h3>各大题得分诊断</h3>
          <span className="exam-panel-summary">共 {mondaiBreakdown.length} 个题型 · 低于 70% 已高亮提示</span>
        </div>
        <div className="exam-diagnosis-grid">
          {mondaiBreakdown.map((item) => {
            const tone = item.percent >= 70 ? "good" : item.percent >= 50 ? "mid" : "low";
            return (
              <div key={item.id} className={`exam-diagnosis-row is-${tone}`}>
                <div className="exam-diagnosis-info">
                  <strong>{item.label} · {item.titleZh}</strong>
                  <small>{item.section}</small>
                </div>
                <div className="exam-diagnosis-meter">
                  <div className="exam-diagnosis-bar">
                    <div style={{ width: `${item.percent}%` }} className={tone} />
                  </div>
                  <span className="exam-diagnosis-fraction">{item.correct}/{item.total}</span>
                  <span className={`exam-diagnosis-pct is-${tone}`}>{item.percent}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="exam-result-footer">
        <Link className="text-button" href={`/exams?level=${paper.level}`}>返回真题远征大厅 <ArrowRight size={15} /></Link>
        <Link className="text-button" href="/records">查看全部学习足迹 <ArrowRight size={15} /></Link>
      </div>
    </motion.section>
  );
}
