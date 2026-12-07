"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BookCheck, Check, Clock3, Download, Flag, Footprints, Trophy } from "lucide-react";
import { useApp } from "./app-provider";
import { Arrival, EmptyState } from "./ui";
import { formatDate, formatDuration, levels } from "@/lib/models";
import type { Level } from "@/lib/models";
import { vocabularyFingerprints, vocabularyLevels } from "@/lib/vocabulary-models";
import type { VocabularyLevel } from "@/lib/vocabulary-models";
import { formatEstimateSession } from "@/lib/estimate-models";

function isVocabularyLevel(value: string): value is VocabularyLevel {
  return (vocabularyLevels as readonly string[]).includes(value);
}

export type RecordNoteSummary = { id: string; title: string; level: Level };

const labelCache = new Map<VocabularyLevel, Record<string, string>>();
const labelRequests = new Map<string, Promise<Record<string, string>>>();

async function fetchLabelsFromUrl(url: string, level: VocabularyLevel): Promise<Record<string, string>> {
  const response = await fetch(url, { cache: "force-cache" });
  if (!response.ok) throw new Error(`词库 ${level} 加载失败（HTTP ${response.status}）`);
  const data: unknown = await response.json();
  if (!Array.isArray(data)) throw new Error(`词库 ${level} 格式无效`);
  const labels: Record<string, string> = {};
  for (const item of data) {
    if (item && typeof item === "object" && typeof item.id === "string" && typeof item.word === "string") {
      labels[`${level}-${item.id}`] = item.word;
    }
  }
  return labels;
}

function loadVocabularyLabels(level: VocabularyLevel, cnCdnBaseUrl?: string): Promise<Record<string, string>> {
  const cached = labelCache.get(level);
  if (cached) return Promise.resolve(cached);
  const version = vocabularyFingerprints[level];
  const key = `${level}:${version}:${cnCdnBaseUrl ?? ""}`;
  const inFlight = labelRequests.get(key);
  if (inFlight) return inFlight;
  const fallbackUrl = `/api/vocabulary/${level}/${version}`;
  const cdnUrl = cnCdnBaseUrl
    ? `${cnCdnBaseUrl.replace(/\/+$/, "")}/vocabulary/${level.toLowerCase()}.json?v=${encodeURIComponent(version)}`
    : undefined;
  const request = (cdnUrl
    ? fetchLabelsFromUrl(cdnUrl, level).catch(() => fetchLabelsFromUrl(fallbackUrl, level))
    : fetchLabelsFromUrl(fallbackUrl, level)
  ).then((labels) => {
    labelCache.set(level, labels);
    return labels;
  }).finally(() => {
    if (labelRequests.get(key) === request) labelRequests.delete(key);
  });
  labelRequests.set(key, request);
  return request;
}

export function Records({ notes }: { notes: RecordNoteSummary[] }) {
  const { user, progress, loading, error, openAuth, cnCdnBaseUrl } = useApp();
  const [tab, setTab] = useState<"attempts" | "exams" | "estimates" | "reads">("attempts");
  const [level, setLevel] = useState("all");
  const [visible, setVisible] = useState(20);
  const [visibleVocabulary, setVisibleVocabulary] = useState(20);
  const [vocabularyLabels, setVocabularyLabels] = useState<Record<string, string>>({});
  const [loadedVocabLevels, setLoadedVocabLevels] = useState<Partial<Record<VocabularyLevel, boolean>>>({});

  const neededVocabLevels = useMemo(() => {
    const set = new Set<VocabularyLevel>();
    for (const attempt of progress.vocabularyAttempts.slice(0, visibleVocabulary)) {
      if (isVocabularyLevel(attempt.level) && attempt.answers.some((answer) => !answer.known)) {
        set.add(attempt.level);
      }
    }
    return [...set];
  }, [progress.vocabularyAttempts, visibleVocabulary]);

  useEffect(() => {
    if (!neededVocabLevels.length) return;
    let active = true;
    for (const vocabLevel of neededVocabLevels) {
      void loadVocabularyLabels(vocabLevel, cnCdnBaseUrl).then((labels) => {
        if (!active) return;
        setVocabularyLabels((prev) => ({ ...prev, ...labels }));
        setLoadedVocabLevels((prev) => (prev[vocabLevel] ? prev : { ...prev, [vocabLevel]: true }));
      }).catch((err: unknown) => {
        if (!active) return;
        console.warn(`[tako-jp] Failed to load vocabulary labels for ${vocabLevel}:`, err);
        setLoadedVocabLevels((prev) => (prev[vocabLevel] ? prev : { ...prev, [vocabLevel]: true }));
      });
    }
    return () => { active = false; };
  }, [neededVocabLevels, cnCdnBaseUrl]);

  const totalQuestions = progress.attempts.reduce((sum, attempt) => sum + attempt.total, 0);
  const totalCorrect = progress.attempts.reduce((sum, attempt) => sum + attempt.correct, 0);
  const average = totalQuestions ? Math.round(totalCorrect / totalQuestions * 100) : null;
  const attempts = progress.attempts.filter((attempt) => level === "all" || attempt.level === level);
  const examAttempts = (progress.examAttempts ?? []).filter((attempt) => level === "all" || attempt.level === level);
  const estimates = progress.estimates.filter((record) => level === "all" || record.level === level);
  const reads = progress.reads.map((read) => ({ ...read, note: notes.find((note) => note.id === read.noteId) }))
    .filter((read) => level === "all" || read.note?.level === level);
  const tabItems = tab === "attempts" ? attempts : tab === "exams" ? examAttempts : tab === "estimates" ? estimates : reads;
  const dates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - 6 + index);
    const end = new Date(date); end.setDate(end.getDate() + 1);
    return {
      label: `${date.getMonth() + 1}/${date.getDate()}`,
      count: progress.attempts.filter((attempt) => Date.parse(attempt.completedAt) >= date.getTime() && Date.parse(attempt.completedAt) < end.getTime()).length,
    };
  });
  const maxActivity = Math.max(1, ...dates.map((day) => day.count));
  function download() {
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), ...progress }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = `tako-jp-${new Date().toISOString().slice(0, 10)}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="records-page">
      {!user && <div className="record-guest-banner"><Footprints size={22} /><span><strong>给这些小小的努力，一个自己的家。</strong><small>注册或登录后，游客记录会自动合并到账号，本机副本继续保留。</small></span><button className="button primary" onClick={openAuth}>领取学习护照 <ArrowRight size={16} /></button></div>}
      <Arrival className="record-overview">
        <section className="record-numbers">
          <div><span><Flag size={16} /> 完成挑战</span><strong>{loading ? "—" : progress.attempts.length}<small>次</small></strong></div>
          <div><span><Trophy size={16} /> 累计正确率</span><strong>{loading || average === null ? "—" : average}<small>{average === null ? "" : "%"}</small></strong></div>
          <div><span><BookCheck size={16} /> 历史已读笔记</span><strong>{loading ? "—" : progress.reads.length}<small>篇</small></strong></div>
        </section>
        <section className="activity-card"><div className="card-title-row"><h2>最近 7 天的小脚步</h2><span>{loading ? "—" : dates.reduce((sum, day) => sum + day.count, 0)} 次挑战</span></div>
          <div className="activity-chart" aria-label="最近七天每天的测验次数">
            {dates.map((day) => <div className="activity-column" key={day.label}><span>{loading ? "—" : day.count}</span><div className="activity-track"><div style={{ height: `${loading ? 0 : day.count / maxActivity * 100}%` }} /></div><small>{day.label}</small></div>)}
          </div>
        </section>
      </Arrival>
      <section className="vocab-history" aria-label="单词抽背记录">
        <div className="card-title-row"><h2>单词抽背 <span>自评</span></h2><Link href="/vocabulary" prefetch={false}>去抽背 <ArrowRight size={16} /></Link></div>
        {progress.vocabularyAttempts.length ? <ul>{progress.vocabularyAttempts.slice(0, visibleVocabulary).map((attempt) =>
          <li key={attempt.id}><strong>{attempt.level} · 认识 {attempt.known} / {attempt.total}</strong>
            <span>{formatDate(attempt.completedAt)} · {formatDuration(attempt.durationSeconds)}</span>
            <div>{attempt.answers.filter((answer) => !answer.known).length ? <>
              <span>待复习</span>{attempt.answers.filter((answer) => !answer.known).map((answer) => {
                const label = vocabularyLabels[`${attempt.level}-${answer.wordId}`];
                const isLoaded = isVocabularyLevel(attempt.level) ? loadedVocabLevels[attempt.level] : true;
                return (
                  <Link key={answer.wordId} href={`/vocabulary?level=${attempt.level}&word=${answer.wordId}`} prefetch={false}>
                    {label ?? (isLoaded ? "已归档单词" : "…")}
                  </Link>
                );
              })}
            </> : <span>本轮全部认识</span>}</div>
          </li>)}</ul> : <p>{loading ? "正在整理抽背记录…" : error ? "抽背记录尚未同步，请先重试上方的同步操作。" : "完成一轮 10 词抽背，记录会保存在这里。"}</p>}
        {progress.vocabularyAttempts.length > visibleVocabulary && <button className="button secondary" onClick={() => setVisibleVocabulary((count) => count + 20)}>更多抽背记录</button>}
      </section>
      <div className="records-toolbar">
        <div className="filter-pills">
          <button className={tab === "attempts" ? "selected" : ""} onClick={() => { setTab("attempts"); setVisible(20); }}>语法试炼 <span>{attempts.length}</span></button>
          <button className={tab === "exams" ? "selected" : ""} onClick={() => { setTab("exams"); setVisible(20); }}>真题远征 <span>{examAttempts.length}</span></button>
          <button className={tab === "estimates" ? "selected" : ""} onClick={() => { setTab("estimates"); setVisible(20); }}>考后估分 <span>{estimates.length}</span></button>
          <button className={tab === "reads" ? "selected" : ""} onClick={() => { setTab("reads"); setVisible(20); }}>历史阅读足迹 <span>{reads.length}</span></button>
        </div>
        <label className="record-level">航线 <select value={level} onChange={(event) => { setLevel(event.target.value); setVisible(20); }}><option value="all">全部等级</option>{levels.map((item) => <option key={item}>{item}</option>)}</select></label>
        <button className="button secondary" onClick={download} disabled={loading || !!error}><Download size={17} /> 导出记录</button>
      </div>
      {loading ? <div className="loading-panel"><span className="loading-cloud" /> 正在整理你的学习足迹…</div> :
        tabItems.length === 0 ? <EmptyState title={tab === "attempts" ? "小小的第一步，还在等你" : tab === "exams" ? "还没有留下真题远征印记" : tab === "estimates" ? "还没有考后估分记录" : "还没有收藏这片风景"} action={<Link className="button primary" href={tab === "attempts" ? "/quiz" : tab === "exams" ? "/exams" : tab === "estimates" ? "/estimate" : "/notes"} prefetch={false}>现在去探索 <ArrowRight size={16} /></Link>}>
          {error ? "记录服务尚未同步成功，请先重试上方的同步操作。" : tab === "attempts" ? "完成一份测验后，成绩、用时和日期会出现在这里。" : tab === "exams" ? "完成一次真题全真远征或分部训练后，估算分、各域正确率与印章会记录在这里。" : tab === "estimates" ? "正式考试后对一遍解答速報，估算分和对错情况会记录在这里。" : "暂无历史笔记阅读记录。"}
        </EmptyState> : <div className="records-list">
          {tab === "attempts" ? attempts.slice(0, visible).map((attempt) => <article className="record-row" key={attempt.id}>
            <span className={`score-medallion ${attempt.percent >= 80 ? "high-score" : ""}`}>{attempt.percent}<small>%</small></span>
            <div className="record-row-main"><h2>{attempt.title} <span>{attempt.level}</span></h2><p><Clock3 size={13} /> {formatDate(attempt.completedAt)}<span>·</span>用时 {formatDuration(attempt.durationSeconds)}</p></div>
            <div className="record-breakdown"><strong>{attempt.correct} / {attempt.total} 正确</strong><span>{attempt.total - attempt.answered} 题留白 · 第一次选择计分</span></div>
            <Link href={`/quiz/${attempt.quizId}`} prefetch={false} className="record-retry">再练一次 <ArrowRight size={16} /></Link>
          </article>) : tab === "exams" ? examAttempts.slice(0, visible).map((attempt) => <article className="record-row record-row-exam" key={attempt.id}>
            <span className={`score-medallion ${attempt.estimatedScore?.passed || attempt.percent >= 75 ? "high-score" : ""}`}>
              {attempt.estimatedScore ? <>{attempt.estimatedScore.total}<small>分</small></> : <>{attempt.percent}<small>%</small></>}
            </span>
            <div className="record-row-main">
              <h2>{attempt.title} <span>{attempt.level} · {attempt.mode === "mock" ? "全真" : "分部"}</span></h2>
              <p><Clock3 size={13} /> {formatDate(attempt.completedAt)}<span>·</span>用时 {formatDuration(attempt.durationSeconds)}</p>
            </div>
            <div className="record-breakdown">
              <strong>{attempt.correct} / {attempt.total} 正确（{attempt.percent}%）</strong>
              <span>
                {attempt.estimatedScore
                  ? attempt.estimatedScore.passed
                    ? `总分与单科均达线（${attempt.estimatedScore.buckets.map((b) => `${b.score}/${b.passMin}`).join(" · ")}）`
                    : attempt.estimatedScore.total >= attempt.estimatedScore.passTotal
                      ? `总分达标，单科未过线（${attempt.estimatedScore.buckets.map((b) => `${b.score}/${b.passMin}`).join(" · ")}）`
                      : `估算未达合格线（总分 ≥${attempt.estimatedScore.passTotal} · 单科 ${attempt.estimatedScore.buckets.map((b) => `${b.score}/${b.passMin}`).join(" · ")}）`
                  : `练习 ${attempt.sectionIds.length} 个科目段`}
              </span>
            </div>
            <div className="record-exam-actions">
              <Link href={`/exams/${attempt.examId}?attempt=${encodeURIComponent(attempt.id)}`} prefetch={false} className="record-retry record-review-btn">
                复盘详情 <ArrowRight size={16} />
              </Link>
              <Link href={`/exams?level=${attempt.level}`} prefetch={false} className="record-retry-sub">
                再考
              </Link>
            </div>
          </article>) : tab === "estimates" ? estimates.slice(0, visible).map((record) => <article className="record-row record-row-exam" key={record.keyId}>
            <span className={`score-medallion ${record.verdict === "passed" ? "high-score" : ""}`}>{record.score.mid}<small>分</small></span>
            <div className="record-row-main">
              <h2>{formatEstimateSession(record.session)} JLPT 正式考试 <span>{record.level} · 自己採点</span></h2>
              <p><Clock3 size={13} /> {formatDate(record.updatedAt)}</p>
            </div>
            <div className="record-breakdown">
              <strong>{record.correct} / {record.total} 正确 · 错 {record.wrong}{record.unsure > 0 ? ` · 不确定 ${record.unsure}` : ""}</strong>
              <span>
                {record.score.low !== record.score.high ? `估分区间 ${record.score.low}–${record.score.high} · ` : ""}
                {record.verdict === "passed" ? `估算已过合格线（≥${record.passTotal}）` : record.verdict === "borderline" ? `能否过线取决于不确定的题（≥${record.passTotal}）` : `估算未达合格条件（总分 ≥${record.passTotal}）`}
              </span>
            </div>
            <Link href={`/estimate/${record.keyId}`} prefetch={false} className="record-retry">查看成绩单 <ArrowRight size={16} /></Link>
          </article>) : reads.slice(0, visible).map((read) => <article key={read.noteId} className="record-row">
            <span className="score-medallion high-score"><Check size={23} /></span><div className="record-row-main"><h2>{read.note?.title ?? "已归档笔记"} <span>{read.note?.level}</span></h2><p>读懂于 {formatDate(read.readAt)}</p></div>
            {read.note ? <Link className="record-retry" href={`/notes/${read.noteId}`} prefetch={false}>再读一遍 <ArrowRight size={16} /></Link> : <span className="muted">源笔记已移除</span>}
          </article>)}
        </div>}
      {tabItems.length > visible && <button className="button secondary load-more" onClick={() => setVisible((count) => count + 20)}>再看一些足迹（已显示 {visible} 条）</button>}
    </div>
  );
}
