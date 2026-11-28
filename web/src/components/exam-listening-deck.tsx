"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BookOpen, FileText, Gauge, Headphones, Pause, Play, RotateCcw, Volume2,
} from "lucide-react";
import { resolveExamAudioUrl } from "@/lib/exam-models";
import type { ExamGroup, ExamMode, ExamQuestion } from "@/lib/exam-models";
import { formatDuration } from "@/lib/models";
import { CloudFriend } from "./ui";
import { ExamText } from "./exam-text";

const speeds = [0.8, 1.0, 1.25] as const;

export function ExamListeningDeck({
  examId,
  group,
  question,
  mode,
  reviewing,
  showRuby,
  memo,
  onMemoChange,
  onMockPause,
  audioPausedCount,
  audioBaseUrl,
}: {
  examId: string;
  group: ExamGroup;
  question: ExamQuestion;
  mode: ExamMode;
  reviewing: boolean;
  showRuby: boolean;
  memo: string;
  onMemoChange: (value: string) => void;
  onMockPause: () => void;
  audioPausedCount: number;
  audioBaseUrl?: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(group.audioDurationSeconds ?? 0);
  const [speed, setSpeed] = useState<number>(1.0);
  const [scriptOpen, setScriptOpen] = useState(false);
  const [audioError, setAudioError] = useState("");
  const [failedPrimarySrc, setFailedPrimarySrc] = useState<string | null>(null);
  const canSeek = mode === "practice" || reviewing;
  const canRevealScript = mode === "practice" || reviewing;
  const primarySrc = group.audioFile ? resolveExamAudioUrl(examId, group.audioFile, audioBaseUrl) : "";
  const fallbackSrc = group.audioFile ? resolveExamAudioUrl(examId, group.audioFile, "/exams/audio") : "";
  const audioSrc = failedPrimarySrc === primarySrc && fallbackSrc ? fallbackSrc : primarySrc;

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = canSeek ? speed : 1.0;
  }, [speed, canSeek]);

  // Reset player UI when switching listening groups (different MP3 file)
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.pause();
    el.currentTime = 0;
  }, [audioSrc]);

  function togglePlay() {
    const el = audioRef.current;
    if (!el) return;
    setAudioError("");
    if (el.paused) {
      void el.play().catch(() => setAudioError("音频未能自动播放，请再次点击播放或检查网络连接。"));
    } else {
      el.pause();
      if (!canSeek) onMockPause();
    }
  }

  function seek(seconds: number) {
    const el = audioRef.current;
    if (!el || !canSeek) return;
    const clamped = Math.max(0, Math.min(duration || el.duration || 0, seconds));
    el.currentTime = clamped;
    setCurrentTime(clamped);
  }

  return (
    <div className="exam-listening-deck">
      <div className="exam-radio-card">
        <div className="exam-radio-mascot">
          <div className={`exam-cloud-headphones${playing ? " is-playing" : ""}`}>
            <Headphones size={18} className="exam-headphone-icon" />
            <CloudFriend />
          </div>
          <div>
            <span className="exam-radio-tag">
              <Volume2 size={13} /> {group.label} · {group.titleZh} 录音
            </span>
            <p className="exam-radio-hint">
              {canSeek
                ? "训练/复盘模式：支持拖动进度条、变速与展开听解原稿。"
                : `全真广播模式：请跟随录音顺序作答（禁止拖回重听${audioPausedCount > 0 ? ` · 已暂停 ${audioPausedCount} 次` : ""}）。`}
            </p>
          </div>
        </div>

        <audio
          ref={audioRef}
          src={audioSrc}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(Math.round(d));
          }}
          onTimeUpdate={(e) => setCurrentTime(Math.floor(e.currentTarget.currentTime))}
          onError={() => {
            if (primarySrc && audioSrc !== fallbackSrc) {
              setFailedPrimarySrc(primarySrc);
              setAudioError("");
              return;
            }
            setAudioError("音频加载失败，请稍后重试。");
          }}
        />

        <div className="exam-radio-controls">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            className="exam-play-btn"
            onClick={togglePlay}
            aria-label={playing ? "暂停听力录音" : "播放听力录音"}
          >
            {playing ? <Pause size={20} /> : <Play size={20} />}
          </motion.button>

          {canSeek && (
            <button
              type="button"
              className="exam-skip-btn"
              onClick={() => seek(currentTime - 5)}
              title="回退 5 秒"
            >
              <RotateCcw size={14} /> -5s
            </button>
          )}

          <div className="exam-radio-progress">
            <div className="exam-waveform" aria-hidden="true">
              {Array.from({ length: 18 }, (_, i) => (
                <span
                  key={i}
                  className={playing ? "is-live" : ""}
                  style={{ animationDelay: `${(i % 6) * 0.11}s`, height: `${30 + ((i * 29) % 60)}%` }}
                />
              ))}
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, duration)}
              value={Math.min(currentTime, Math.max(1, duration))}
              disabled={!canSeek}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="听力音频进度"
            />
            <div className="exam-radio-time">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          {canSeek && (
            <button
              type="button"
              className="exam-speed-btn"
              onClick={() => setSpeed((prev) => speeds[(speeds.indexOf(prev as 0.8 | 1.0 | 1.25) + 1) % speeds.length])}
              title="切换播放倍速"
            >
              <Gauge size={14} /> {speed}x
            </button>
          )}
        </div>

        {audioError && <p className="inline-error">{audioError}</p>}
      </div>

      {/* メモ Dot-grid scratchpad (authentic JLPT listening booklet memo area) */}
      <div className="exam-memo-pad">
        <label htmlFor={`memo-${question.key}`}>
          <FileText size={14} /> － メモ － 随手速记本（{question.number}）
          <small>自动随进度保存</small>
        </label>
        <textarea
          id={`memo-${question.key}`}
          rows={question.visualMode === "audio-only" ? 5 : 2}
          value={memo}
          onChange={(e) => onMemoChange(e.target.value)}
          placeholder="听录音时随手记下时间、人物、数字、排除项关键词…"
        />
      </div>

      {/* Listening script reveal (practice / review mode only) */}
      {canRevealScript && question.script && (
        <div className="exam-script-box">
          <button
            type="button"
            className="exam-script-toggle"
            onClick={() => setScriptOpen((open) => !open)}
            aria-expanded={scriptOpen}
          >
            <BookOpen size={15} />
            <span>{scriptOpen ? "收起本题听解原稿（スクリプト）" : "展开本题听解原稿（スクリプト）"}</span>
          </button>
          <AnimatePresence>
            {scriptOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="exam-script-body"
              >
                <div lang="ja">
                  {question.script.intro && (
                    <p className="exam-script-intro">
                      <ExamText text={question.script.intro} showRuby={showRuby} />
                    </p>
                  )}
                  <div className="exam-script-dialogue">
                    {question.script.lines.map((line, i) => (
                      <div key={i} className={`exam-script-line speaker-${(line.speaker ?? "N").toLowerCase()}`}>
                        {line.speaker && <span className="exam-speaker-badge">{line.speaker}</span>}
                        <p><ExamText text={line.text} showRuby={showRuby} /></p>
                      </div>
                    ))}
                  </div>
                  {question.script.question && (
                    <p className="exam-script-question">
                      <strong>設問：</strong>
                      <ExamText text={question.script.question} showRuby={showRuby} />
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
