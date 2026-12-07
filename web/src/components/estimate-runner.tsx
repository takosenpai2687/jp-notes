"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { toPng } from "html-to-image";
import { ArrowLeft, Check, CircleHelp, Download, ExternalLink, PencilLine, RotateCcw, ScrollText, X } from "lucide-react";
import { examDomainLabels, examDomains } from "@/lib/exam-models";
import {
  computeEstimate, defaultEstimateMark, estimateMarks, estimateStorageKey,
  flattenEstimateQuestions, formatEstimateSession, parseEstimateMarks,
} from "@/lib/estimate-models";
import type {
  AnswerKey, EstimateMark, EstimateMarks, EstimateQuestion, EstimateRange, EstimateResult, EstimateVerdict,
} from "@/lib/estimate-models";

const markMeta: Record<EstimateMark, { label: string; symbol: string }> = {
  correct: { label: "对", symbol: "○" },
  wrong: { label: "错", symbol: "×" },
  unsure: { label: "不确定", symbol: "？" },
};
const circled = ["①", "②", "③", "④"];
const verdictStatus: Record<EstimateVerdict, { text: string; className: string }> = {
  passed: { text: "✓ 达标", className: "is-pass" },
  borderline: { text: "？ 待定", className: "is-wait" },
  failed: { text: "✗ 未达基准", className: "is-fail" },
};

function rangeText(range: EstimateRange) {
  return range.low === range.high ? String(range.mid) : `${range.low}–${range.high}`;
}

function headline(result: EstimateResult) {
  if (result.verdict === "passed") {
    return result.nearLine
      ? "估算已过合格线，但离线不远，正式成绩可能有出入"
      : "即使不确定的题全算错，总分与各单科也都过线";
  }
  if (result.verdict === "borderline") return "能否合格，取决于那些不确定的题";
  if (result.score.high >= result.passTotal) return "总分够了，但有单科未达最低基准分";
  return result.nearLine ? "估算略低于合格线，差距不大，等正式成绩揭晓" : "这次估算未达合格线，复盘弱项后再出发";
}

const subscribe = () => () => {};

function readStoredMarks(storageKey: string, answerKey: AnswerKey): EstimateMarks {
  try {
    const stored = localStorage.getItem(storageKey);
    return stored ? parseEstimateMarks(JSON.parse(stored), answerKey) : {};
  } catch {
    return {};
  }
}

export function EstimateRunner({ answerKey }: { answerKey: AnswerKey }) {
  // Marks live in localStorage, so the workspace only mounts on the client.
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  if (!hydrated) return <div className="estimate-page" aria-busy="true" />;
  return <EstimateWorkspace key={`${answerKey.id}:${answerKey.version}`} answerKey={answerKey} />;
}

function EstimateWorkspace({ answerKey }: { answerKey: AnswerKey }) {
  const storageKey = estimateStorageKey(answerKey.id, answerKey.version);
  const questions = useMemo(() => flattenEstimateQuestions(answerKey), [answerKey]);
  const [marks, setMarks] = useState<EstimateMarks>(() => readStoredMarks(storageKey, answerKey));
  const [view, setView] = useState<"form" | "result">("form");

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(marks)); } catch {}
  }, [marks, storageKey]);

  const result = useMemo(() => computeEstimate(answerKey, marks), [answerKey, marks]);
  const markOf = (question: EstimateQuestion) => marks[question.key] ?? defaultEstimateMark(question);
  const title = `${answerKey.level} ${formatEstimateSession(answerKey.session)}`;

  function setMark(question: EstimateQuestion, mark: EstimateMark) {
    setMarks((previous) => {
      const next = { ...previous };
      if (mark === defaultEstimateMark(question)) delete next[question.key];
      else next[question.key] = mark;
      return next;
    });
  }

  function showResult() {
    setView("result");
    window.scrollTo({ top: 0 });
  }

  if (view === "result") {
    return (
      <EstimateReport
        answerKey={answerKey}
        title={title}
        result={result}
        questions={questions}
        markOf={markOf}
        onBack={() => setView("form")}
      />
    );
  }

  return (
    <div className="estimate-page">
      <header className="estimate-head">
        <Link href={`/estimate?level=${answerKey.level}`} prefetch={false} className="text-button">
          <ArrowLeft size={15} /> 返回场次列表
        </Link>
        <div className="estimate-head-title">
          <span className="exam-cert-level">{answerKey.level}</span>
          <h1>{formatEstimateSession(answerKey.session)} 考后估分</h1>
        </div>
        <p className="muted">
          下面是解答速報给出的正确答案。默认每题都算对，只需要把<strong>做错的</strong>点成「错」、
          <strong>记不清的</strong>点成「不确定」。不确定的题不会直接扣分，只会让估分变成一个区间。
        </p>
        <p className="estimate-source">
          答案来源：
          <a href={answerKey.source.url} target="_blank" rel="noreferrer">
            {answerKey.source.name} <ExternalLink size={12} />
          </a>
          <span>（非官方答案，更新于 {answerKey.updatedAt}）</span>
        </p>
        {answerKey.notice && <p className="estimate-notice" role="note"><CircleHelp size={15} /> {answerKey.notice}</p>}
      </header>

      {answerKey.sections.map((section) => (
        <section key={section.id} className="estimate-section" aria-labelledby={`estimate-${section.id}`}>
          <h2 id={`estimate-${section.id}`} lang="ja">
            {section.title}
            <span>{result.domainStats[section.domain].total} 题</span>
          </h2>
          {section.groups.map((group, groupIndex) => {
            const groupQuestions = questions.filter((q) => q.sectionId === section.id && q.groupIndex === groupIndex);
            const hasHints = groupQuestions.some((q) => q.hint !== "");
            return (
              <div key={`${group.label}-${groupIndex}`} className="estimate-group">
                <div className="estimate-group-head">
                  <strong lang="ja">{group.label}</strong>
                  <span lang="ja">{group.title}</span>
                </div>
                <ol className={`estimate-list${hasHints ? " has-hints" : ""}`}>
                  {groupQuestions.map((question) => {
                    const mark = markOf(question);
                    return (
                      <li key={question.key} className={`estimate-q is-${mark}`}>
                        <span className="estimate-q-no">{question.number}</span>
                        <span className="estimate-q-ans" title={question.answer ? `正确选项 ${question.answer}` : "来源未给出选项号"}>
                          {question.answer ? circled[question.answer - 1] : "—"}
                        </span>
                        {hasHints && <span className="estimate-q-hint" lang="ja">{question.hint || "（来源未给出文字）"}</span>}
                        {question.disputed !== undefined && (
                          <span className="estimate-q-flag">
                            存疑{question.disputed
                              ? `：另有答案 ${circled[Number(question.disputed) - 1]}${question.hint ? "，文字可能对应它" : ""}`
                              : ""}
                          </span>
                        )}
                        <div className="estimate-q-marks" role="group" aria-label={`${section.title} ${group.label} 第 ${question.number} 题`}>
                          {estimateMarks.map((item) => (
                            <button
                              key={item}
                              type="button"
                              className={`estimate-mark is-${item}`}
                              aria-pressed={mark === item}
                              onClick={() => setMark(question, item)}
                            >
                              {markMeta[item].label}
                            </button>
                          ))}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </section>
      ))}

      <div className="estimate-bar" role="status">
        <div className="estimate-bar-score">
          <span className="exam-cert-label">参考估算</span>
          <strong>{result.score.mid}<small>/ {result.totalMax}</small></strong>
          {result.score.low !== result.score.high && <em>区间 {rangeText(result.score)}</em>}
        </div>
        <div className="estimate-bar-counts">
          <span className="is-good">对 {result.correct}</span>
          <span className="is-bad">错 {result.wrong}</span>
          <span className="is-wait">不确定 {result.unsure}</span>
        </div>
        <div className="estimate-bar-actions">
          <button type="button" className="exam-util-btn" onClick={() => setMarks({})} disabled={Object.keys(marks).length === 0}>
            <RotateCcw size={14} /> 重置
          </button>
          <button type="button" className="button primary exam-btn-warm" onClick={showResult}>
            <ScrollText size={16} /> 生成成绩单
          </button>
        </div>
      </div>
    </div>
  );
}

function EstimateReport({ answerKey, title, result, questions, markOf, onBack }: {
  answerKey: AnswerKey;
  title: string;
  result: EstimateResult;
  questions: EstimateQuestion[];
  markOf: (question: EstimateQuestion) => EstimateMark;
  onBack: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const stamp = result.verdict === "passed"
    ? { text: "合格見込み", tone: "passed" }
    : { text: result.verdict === "borderline" ? "五分五分" : "あと一歩", tone: "almost" };
  const domains = examDomains.filter((domain) => result.domainStats[domain].total > 0);
  const hasRange = result.score.low !== result.score.high;

  async function downloadPoster() {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, backgroundColor: "#fffdf8" });
      const link = document.createElement("a");
      link.download = `tako-jp-estimate-${answerKey.id}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      // ignore export failure silently
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="exam-result-wrap estimate-result">
      <div ref={cardRef} className="exam-result-card">
        <div className="exam-cert-inner">
          <header className="exam-cert-header">
            <div className="exam-cert-title-col">
              <div className="exam-cert-kicker">
                <span className="exam-cert-doc-ja" lang="ja">日本語能力試験 · 自己採点成績通知書</span>
                <span className="exam-cert-meta-tag" lang="ja">おつかれさまでした</span>
              </div>
              <div className="exam-cert-exam-line">
                <span className="exam-cert-level">{answerKey.level}</span>
                <h1>{formatEstimateSession(answerKey.session)} JLPT 正式考试</h1>
                <span className="exam-cert-mode">解答速報对答案</span>
              </div>
              <p className="exam-cert-verdict">{headline(result)}</p>
            </div>
            <div className="exam-cert-stamp-col">
              <div className={`exam-result-stamp estimate-stamp ${stamp.tone}`}>
                <strong lang="ja">{stamp.text}</strong>
                <small>{answerKey.level} · {answerKey.session.replace("-", ".")}</small>
              </div>
            </div>
          </header>

          <div className="exam-cert-ledger">
            <div className="exam-cert-hero-score">
              <span className="exam-cert-label">参考估算总分</span>
              <div className="exam-cert-big-num">
                <strong>{result.score.mid}</strong>
                <span className="exam-cert-denom">/ {result.totalMax}</span>
              </div>
              <span className="exam-cert-sub">
                {hasRange && <>浮动区间 <b>{rangeText(result.score)}</b> · </>}
                合格线 ≥ {result.passTotal} · 正确率 <b>{result.percent}%</b>
              </span>
            </div>
            <dl className="exam-cert-metrics">
              <div><dt>答对</dt><dd className="is-good">{result.correct}<span>题</span></dd></div>
              <div><dt>答错</dt><dd className={result.wrong > 0 ? "is-bad" : ""}>{result.wrong}<span>题</span></dd></div>
              <div><dt>不确定</dt><dd>{result.unsure}<span>题</span></dd></div>
              <div><dt>总题数</dt><dd>{result.total}<span>题</span></dd></div>
            </dl>
          </div>

          <div className="exam-cert-section">
            <div className="exam-cert-section-head">
              <span className="exam-cert-label">得点区分別成績（单项基准分校验）</span>
              <span className="exam-cert-pass-note">
                须同时满足：{result.buckets.map((bucket) => `${bucket.labelZh} ≥ ${bucket.passMin}`).join(" · ")}
              </span>
            </div>
            <div className="exam-buckets-ledger">
              {result.buckets.map((bucket) => {
                const percent = (value: number) => Math.min(100, (value / bucket.max) * 100);
                const status = verdictStatus[bucket.verdict];
                return (
                  <div key={bucket.id} className={`exam-bucket-row ${status.className}`}>
                    <div className="exam-bucket-meta">
                      <strong>{bucket.labelZh}</strong>
                      <span className="exam-bucket-status">{status.text}</span>
                    </div>
                    <div className="exam-bucket-meter-wrap">
                      <div className="exam-bucket-bar">
                        <div className="exam-bucket-fill" style={{ width: `${percent(bucket.mid)}%` }} />
                        {bucket.low !== bucket.high && (
                          <span
                            className="estimate-bucket-range"
                            style={{ left: `${percent(bucket.low)}%`, width: `${percent(bucket.high) - percent(bucket.low)}%` }}
                          />
                        )}
                        <span className="exam-bucket-line" style={{ left: `${percent(bucket.passMin)}%` }} title={`单项基准分 ${bucket.passMin}`} />
                      </div>
                    </div>
                    <div className="exam-bucket-score">
                      <strong>{bucket.mid}</strong>
                      <small>
                        / {bucket.max}（{bucket.low !== bucket.high ? `区间 ${rangeText(bucket)} · ` : ""}基准 {bucket.passMin}）
                      </small>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="exam-cert-domains estimate-domains">
            {domains.map((domain) => {
              const stat = result.domainStats[domain];
              const percent = Math.round((stat.correct / stat.total) * 100);
              return (
                <div key={domain} className="exam-cert-domain-cell">
                  <span className="exam-cert-domain-name" lang="ja">{examDomainLabels[domain]}</span>
                  <div className="exam-cert-domain-val">
                    <strong>{stat.correct}<small>/{stat.total}</small></strong>
                    <span className={`exam-cert-domain-pct ${percent >= 75 ? "is-good" : percent >= 55 ? "is-mid" : "is-low"}`}>
                      {percent}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="estimate-sheet">
            <div className="exam-cert-section-head">
              <span className="exam-cert-label">全卷答题卡（题号与对错）</span>
              <span className="estimate-legend">
                {estimateMarks.map((mark) => (
                  <span key={mark} className={`estimate-chip is-${mark}`}><i>{markMeta[mark].symbol}</i>{markMeta[mark].label}</span>
                ))}
              </span>
            </div>
            <div className="estimate-table-wrap">
              <table className="estimate-table">
                <thead>
                  <tr>
                    <th scope="col">科目</th><th scope="col">大题</th><th scope="col">题号 · 对错</th>
                    <th scope="col">错题</th><th scope="col" className="is-right">答对</th>
                  </tr>
                </thead>
                <tbody>
                  {answerKey.sections.flatMap((section) =>
                    section.groups.map((group, groupIndex) => {
                      const groupQuestions = questions.filter((q) => q.sectionId === section.id && q.groupIndex === groupIndex);
                      const tally = result.groups.find((item) => item.sectionId === section.id && item.groupIndex === groupIndex)!;
                      const percent = Math.round((tally.correct / tally.total) * 100);
                      const wrong = groupQuestions.filter((q) => markOf(q) === "wrong").map((q) => q.number);
                      return (
                        <tr key={`${section.id}-${groupIndex}`} className={groupIndex === 0 ? "is-section-start" : undefined}>
                          {groupIndex === 0 && (
                            <th className="estimate-cell-section" rowSpan={section.groups.length} scope="rowgroup" lang="ja">{section.title}</th>
                          )}
                          <th className="estimate-cell-group" scope="row" lang="ja">
                            <strong>{group.label}</strong><small>{group.title}</small>
                          </th>
                          <td>
                            <div className="estimate-chips">
                              {groupQuestions.map((question) => {
                                const mark = markOf(question);
                                return (
                                  <span key={question.key} className={`estimate-chip is-${mark}`} title={`第 ${question.number} 题 ${markMeta[mark].label}`}>
                                    <b>{question.number}</b><i>{markMeta[mark].symbol}</i>
                                  </span>
                                );
                              })}
                            </div>
                          </td>
                          <td className="estimate-cell-wrong">{wrong.length > 0 ? wrong.join("、") : "—"}</td>
                          <td className="estimate-cell-score">
                            <strong>{tally.correct}</strong>/{tally.total}
                            <span className={percent >= 70 ? "is-good" : percent >= 50 ? "is-mid" : "is-low"}>{percent}%</span>
                          </td>
                        </tr>
                      );
                    }))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>合计 {result.total} 题</td>
                    <td className="estimate-cell-wrong">错 {result.wrong}{result.unsure > 0 ? ` · 不确定 ${result.unsure}` : ""}</td>
                    <td className="estimate-cell-score">{result.correct}/{result.total} · {result.percent}%</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <p className="exam-cert-footnote">
            ※ 参考估算分按各得点区分的正确率等比换算；「不确定」的题全算错为区间下限、全算对为上限、各算一半为估算值。
            JLPT 官方采用 IRT 尺度分，本结果仅供参考。<br />
            ※ 对错依据 {answerKey.source.name}（非官方答案，更新于 {answerKey.updatedAt}）与本人自报。
          </p>
          <div className="estimate-brand"><span>TAKO-JP</span><span>{title} · 自己採点</span></div>
        </div>
      </div>

      <div className="exam-result-actions">
        <div className="exam-result-actions-primary">
          <button type="button" className="button primary exam-btn-warm" onClick={onBack}>
            <PencilLine size={16} /> 返回修改对错
          </button>
        </div>
        <div className="exam-result-actions-util">
          <button type="button" className="exam-util-btn" onClick={() => void downloadPoster()} disabled={exporting}>
            <Download size={14} /> {exporting ? "生成中…" : "保存成绩海报"}
          </button>
          <Link href={`/estimate?level=${answerKey.level}`} prefetch={false} className="exam-util-btn">
            <ArrowLeft size={14} /> 返回场次列表
          </Link>
        </div>
      </div>

      <p className="estimate-result-hint">
        {result.verdict === "passed" ? <Check size={15} /> : result.verdict === "failed" ? <X size={15} /> : <CircleHelp size={15} />}
        {result.unsure > 0
          ? `你有 ${result.unsure} 题标为不确定：想起来之后回去改成「对」或「错」，区间会收窄。`
          : "所有题都已确认，估算值不再有浮动区间。"}
      </p>
    </section>
  );
}
