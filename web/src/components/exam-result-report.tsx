"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { toPng } from "html-to-image";
import {
  ArrowLeft, ArrowRight, Award, BookOpen, Check, Clock3, Download, Flag,
  LoaderCircle, RotateCcw, Sparkles, X,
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
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, backgroundColor: "#fffcf7" });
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

  return (
    <motion.section
      className="exam-result-wrap"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div ref={cardRef} className="exam-result-card">
        {!reducedMotion && (
          <div className="confetti-field" aria-hidden="true">
            {Array.from({ length: 16 }, (_, i) => (
              <motion.i
                key={i}
                style={{
                  left: `${5 + i * 6}%`,
                  background: ["#e09f74", "#68c4ec", "#f7cc71", "#86d9ba"][i % 4],
                }}
                initial={{ y: -35, opacity: 0, rotate: i * 25 }}
                animate={{
                  y: [0, 150, 290],
                  x: [0, (i % 2 ? 1 : -1) * 26],
                  opacity: [0, 1, 0],
                  rotate: i * 25 + 210,
                }}
                transition={{ duration: 2.3, delay: i * 0.05 }}
              />
            ))}
          </div>
        )}

        <div className="exam-result-top">
          <div className="exam-result-mascot">
            <CloudFriend />
            <span>{isHistoricalReview ? `历史复盘 · ${formatDate(attempt.completedAt)}` : "おつかれさまでした！"}</span>
          </div>
          <motion.div
            className={`exam-result-stamp ${stampTone}`}
            initial={reducedMotion ? { opacity: 1 } : { scale: 2.1, opacity: 0, rotate: -18 }}
            animate={{ scale: 1, opacity: 1, rotate: 9 }}
            transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.25 }}
          >
            <strong>{stampText}</strong>
            <small>{paper.level} · {paper.year}</small>
          </motion.div>
        </div>

        <div className="exam-result-hero">
          <div className="result-ring exam-ring">
            <svg viewBox="0 0 160 160" aria-label={`正确率 ${attempt.percent}%`}>
              <circle cx="80" cy="80" r="65" className="ring-track" />
              <motion.circle
                cx="80"
                cy="80"
                r="65"
                className="ring-value exam-ring-value"
                strokeDasharray={408.4}
                initial={{ strokeDashoffset: 408.4 }}
                animate={{ strokeDashoffset: 408.4 * (1 - attempt.percent / 100) }}
                transition={{ duration: 1.1, ease: "easeOut" }}
              />
            </svg>
            <div>
              <strong>{attempt.percent}<small>%</small></strong>
              <span>综合正确率</span>
            </div>
          </div>

          <div className="exam-result-headline">
            <p className="eyebrow"><Award size={14} /> {attempt.title} · {attempt.mode === "mock" ? "全真远征" : "分部训练"}</p>
            <h2>
              {est
                ? est.passed
                  ? "恭喜！总分与各单科均已达官方合格线"
                  : est.total >= est.passTotal
                    ? "总分已达标，但有单科未达最低及格线，补强弱项就稳了！"
                    : "离合格线只差一点点，复盘后更稳！"
                : attempt.percent >= 80
                  ? "这片考场海域，已被你稳稳拿下！"
                  : "每一次认真模考，都是实力的刻度。"}
            </h2>
            {est && (
              <div className="exam-est-score-box">
                <div className="exam-est-total">
                  <span>参考估算总分</span>
                  <strong>{est.total} <small>/ 180（总分及格线 ≥ {est.passTotal}）</small></strong>
                </div>
                <p className="exam-est-disclaimer">
                  单科最低及格线：{est.buckets.map((b) => `${b.labelZh} ≥ ${b.passMin}/${b.max}`).join(" · ")}（须同时满足）。
                  ※ 按各评分域正确率等比换算，仅供考前摸底参考，非 JLPT 官方 IRT 尺度分。
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="result-stats exam-result-stats">
          <div><Check size={18} /><strong>{attempt.correct}</strong><span>答对</span></div>
          <div><X size={18} /><strong>{attempt.answered - attempt.correct}</strong><span>答错</span></div>
          <div><Flag size={18} /><strong>{attempt.total - attempt.answered}</strong><span>留白</span></div>
          <div><Clock3 size={18} /><strong>{formatDuration(attempt.durationSeconds)}</strong><span>总用时</span></div>
        </div>

        {est && (
          <div className="exam-buckets-grid">
            {est.buckets.map((bucket) => (
              <div key={bucket.id} className={`exam-bucket-card${bucket.passed ? " is-pass" : " is-fail"}`}>
                <div className="exam-bucket-head">
                  <strong>{bucket.labelZh}</strong>
                  <span>{bucket.score} / {bucket.max}（基准 {bucket.passMin}）</span>
                </div>
                <div className="exam-bucket-bar">
                  <div className="exam-bucket-fill" style={{ width: `${Math.min(100, (bucket.score / bucket.max) * 100)}%` }} />
                  <span
                    className="exam-bucket-line"
                    style={{ left: `${(bucket.passMin / bucket.max) * 100}%` }}
                    title={`基准分 ${bucket.passMin}`}
                  />
                </div>
                <small>{bucket.passed ? "✓ 已达单项基准分" : "✗ 低于单项基准分"}</small>
              </div>
            ))}
          </div>
        )}

        <div className="exam-domains-strip">
          {domains.map((domain) => {
            const st = attempt.domainStats[domain];
            const pct = Math.round((st.correct / st.total) * 100);
            return (
              <div key={domain} className="exam-domain-pill">
                <span>{examDomainLabels[domain]}</span>
                <strong>{st.correct} / {st.total}</strong>
                <small>{pct}%</small>
              </div>
            );
          })}
        </div>
      </div>

      {!isHistoricalReview && (
        <div className="result-save" role="status">
          {saving ? (
            <><LoaderCircle size={16} className="spin" /> 正在保存本次真题远征足迹…</>
          ) : saved ? (
            <><Check size={16} /> {isLoggedIn ? "本次远征成绩已同步到你的账号" : "本次远征成绩已保存在此浏览器"}</>
          ) : null}
        </div>
      )}
      {!isHistoricalReview && saveError && (
        <div className="save-error" role="alert">
          <p>{saveError}</p>
          <button type="button" className="button secondary" onClick={onRetrySave} disabled={saving}>重试保存</button>
        </div>
      )}

      <div className="exam-result-actions">
        <button type="button" className="button primary exam-btn-warm" onClick={() => onReview(false)}>
          <BookOpen size={17} /> 全卷复盘与答题卡
        </button>
        {attempt.correct < attempt.total && (
          <button type="button" className="button secondary" onClick={() => onReview(true)}>
            <Sparkles size={16} /> 只看错题与留白（{attempt.total - attempt.correct} 题）
          </button>
        )}
        <button type="button" className="button secondary" onClick={() => void downloadPostcard()} disabled={exporting}>
          <Download size={16} /> {exporting ? "生成中…" : "保存成绩明信片"}
        </button>
        <button type="button" className="button secondary" onClick={onRestart} disabled={saving}>
          <RotateCcw size={16} /> 重新挑战
        </button>
        {isHistoricalReview && (
          <Link href="/records" prefetch={false} className="button secondary">
            <ArrowLeft size={16} /> 返回学习足迹
          </Link>
        )}
      </div>

      {/* Per-section Pacing vs Official JLPT Duration */}
      <section className="exam-pacing-card">
        <div className="exam-pacing-head">
          <h3><Clock3 size={16} /> 各科目段用时对比（{paper.year} 年 {paper.level} 官方考规）</h3>
          <span>总用时 {formatDuration(attempt.durationSeconds)} / 规定 {activeSections.reduce((s, x) => s + x.durationMinutes, 0)} 分钟</span>
        </div>
        <div className="exam-pacing-grid">
          {activeSections.map((sec) => {
            const actualSec = attempt.sectionDurations[sec.id] ?? 0;
            const officialSec = sec.durationMinutes * 60;
            const diffSec = actualSec - officialSec;
            const ratio = Math.min(130, Math.round((actualSec / Math.max(1, officialSec)) * 100));
            const statusClass = diffSec > 0 ? "is-over" : "is-within";
            const statusText = diffSec > 0
              ? `超出 ${formatDuration(diffSec)}`
              : diffSec === 0
                ? "刚好按时"
                : `充裕 ${formatDuration(Math.abs(diffSec))}`;
            return (
              <div key={sec.id} className={`exam-pacing-item ${statusClass}`}>
                <div className="exam-pacing-row">
                  <strong>{sec.titleZh}</strong>
                  <span className="exam-pacing-badge">{statusText}</span>
                </div>
                <div className="exam-pacing-nums">
                  <span>实际 <b>{formatDuration(actualSec)}</b></span>
                  <small>官方规定 {sec.durationMinutes} 分钟</small>
                </div>
                <div className="exam-pacing-bar">
                  <div style={{ width: `${Math.min(100, ratio)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="exam-diagnosis-card">
        <h3>各大题得分诊断</h3>
        <div className="exam-diagnosis-grid">
          {mondaiBreakdown.map((item) => (
            <div key={item.id} className="exam-diagnosis-row">
              <div>
                <strong>{item.label} · {item.titleZh}</strong>
                <small>{item.section}</small>
              </div>
              <div className="exam-diagnosis-bar">
                <div style={{ width: `${item.percent}%` }} className={item.percent >= 70 ? "good" : item.percent >= 50 ? "mid" : "low"} />
              </div>
              <span className="exam-diagnosis-score">{item.correct}/{item.total} ({item.percent}%)</span>
            </div>
          ))}
        </div>
      </section>

      <div className="exam-result-footer">
        <Link className="text-button" href={`/exams?level=${paper.level}`}>返回真题远征大厅 <ArrowRight size={15} /></Link>
        <Link className="text-button" href="/records">查看全部学习足迹 <ArrowRight size={15} /></Link>
      </div>
    </motion.section>
  );
}
