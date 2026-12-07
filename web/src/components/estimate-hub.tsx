"use client";

import Link from "next/link";
import { useEffect } from "react";
import { motion } from "motion/react";
import { ArrowRight, Calculator, CircleHelp, Hourglass } from "lucide-react";
import { useApp } from "./app-provider";
import { Arrival, CloudFriend, EmptyState } from "./ui";
import { formatDate, levels } from "@/lib/models";
import type { Level } from "@/lib/models";
import { estimateScoring, formatEstimateSession } from "@/lib/estimate-models";
import type { AnswerKeySummary } from "@/lib/estimate-models";

export function EstimateHub({ level, keys }: { level: Level; keys: AnswerKeySummary[] }) {
  const { progress, setPreferredLevel } = useApp();
  const levelKeys = keys.filter((key) => key.level === level);
  const scoring = estimateScoring[level];

  useEffect(() => {
    setPreferredLevel(level);
  }, [level, setPreferredLevel]);

  return (
    <div className="exam-hub-page">
      <title>{`${level} 考后估分 · tako-jp`}</title>
      <div className="level-tabs" aria-label="选择 JLPT 难度">
        {levels.map((item, index) => (
          <Link
            key={item}
            href={`/estimate?level=${item}`}
            className={`level-tab ${level === item ? "selected" : ""}`}
            aria-current={level === item ? "page" : undefined}
          >
            <strong>{item}</strong>
            <span>{["入门", "基础", "进阶", "熟练", "精通"][index]}</span>
            {level === item && <motion.span layoutId="level-estimate" className="level-tab-line" />}
          </Link>
        ))}
      </div>

      <Arrival className="exam-hub-banner">
        <div className="exam-hub-banner-copy">
          <p className="eyebrow"><Calculator size={14} /> JLPT 自己採点 · {level}</p>
          <h1>刚考完 {level}？对一遍答案，先看看大概多少分</h1>
          <p className="muted">
            对照解答速報，把做错和拿不准的题点出来即可。按 {level} 的官方得点区分估算：
            {scoring.buckets.map((bucket) => `${bucket.labelZh} ${bucket.max} 分（基准 ${bucket.passMin}）`).join("、")}，
            总分 {scoring.passTotal} 分合格。
          </p>
        </div>
        <div className="exam-hub-mascot">
          <span className="cloud-note">おつかれさま！</span>
          <CloudFriend />
        </div>
      </Arrival>

      {levelKeys.length === 0 ? (
        <EmptyState title={`${level} 暂无可估分的场次`}>
          还没有整理这个难度的解答速報，可以先切换其他难度。
        </EmptyState>
      ) : (
        <div className="estimate-session-list">
          {levelKeys.map((key) => {
            const ready = key.status === "ready";
            const saved = progress.estimates.find((record) => record.keyId === key.id);
            return (
              <article key={key.id} className={`estimate-session-card${ready ? "" : " is-pending"}`}>
                <div className="estimate-session-main">
                  <div className="estimate-session-title">
                    <span className="exam-cert-level">{key.level}</span>
                    <h2>{formatEstimateSession(key.session)} 正式考试</h2>
                    <span className={`estimate-status${ready ? " is-ready" : ""}`}>
                      {ready ? "可估分" : "答案待发布"}
                    </span>
                  </div>
                  <p className="estimate-session-meta">
                    {ready && <span>共 {key.questionCount} 题</span>}
                    {ready && key.disputedCount > 0 && (
                      <span className="is-warn"><CircleHelp size={13} /> {key.disputedCount} 题答案存疑</span>
                    )}
                    <span>来源：{key.sourceName}</span>
                    <span>更新于 {key.updatedAt}</span>
                  </p>
                  {key.notice && <p className="estimate-session-notice">{key.notice}</p>}
                  {ready && saved && (
                    <p className="estimate-session-saved">
                      我的估分 <strong>{saved.score.mid}</strong> / {saved.totalMax}
                      {saved.score.low !== saved.score.high && `（区间 ${saved.score.low}–${saved.score.high}）`}
                      {" · "}对 {saved.correct} 错 {saved.wrong}{saved.unsure > 0 && ` 不确定 ${saved.unsure}`}
                      {" · "}{formatDate(saved.updatedAt)}
                    </p>
                  )}
                </div>
                {ready ? (
                  <Link href={`/estimate/${key.id}`} prefetch={false} className="button primary exam-btn-warm">
                    {saved ? "查看 / 修改" : "开始估分"} <ArrowRight size={16} />
                  </Link>
                ) : (
                  <span className="estimate-session-wait"><Hourglass size={15} /> 敬请期待</span>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
