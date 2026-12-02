"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BookOpen, FileText, Gauge, LocateFixed, Pause, Play, RotateCcw, RotateCw, Volume1, Volume2, VolumeX,
} from "lucide-react";
import { resolveExamAudioUrl } from "@/lib/exam-models";
import type { ExamGroup, ExamQuestion } from "@/lib/exam-models";
import { formatDuration } from "@/lib/models";
import { ExamText } from "./exam-text";

const speeds = [0.75, 0.85, 1.0, 1.15, 1.25, 1.5] as const;
const WAVE_BARS = 56;
const waveformCache = new Map<string, number[]>();
const fallbackPeaks = Array.from({ length: WAVE_BARS }, () => 0.16);

async function decodeWaveformPeaks(url: string, signal: AbortSignal): Promise<number[]> {
  const cached = waveformCache.get(url);
  if (cached) return cached;
  const response = await fetch(url, { signal, cache: "force-cache" });
  if (!response.ok) throw new Error("waveform fetch failed");
  const arrayBuffer = await response.arrayBuffer();
  signal.throwIfAborted();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channel = audioBuffer.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(channel.length / WAVE_BARS));
    const raw: number[] = [];
    let maxRms = 0;
    for (let i = 0; i < WAVE_BARS; i++) {
      const start = i * blockSize;
      const end = Math.min(channel.length, start + blockSize);
      const step = Math.max(1, Math.floor((end - start) / 600));
      let sumSq = 0;
      let count = 0;
      for (let j = start; j < end; j += step) {
        const sample = channel[j];
        sumSq += sample * sample;
        count += 1;
      }
      const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
      raw.push(rms);
      if (rms > maxRms) maxRms = rms;
    }
    const normalized = raw.map((v) => {
      const norm = maxRms > 0 ? v / maxRms : 0;
      return Number(Math.max(0.08, Math.min(1, Math.pow(norm, 0.72))).toFixed(3));
    });
    waveformCache.set(url, normalized);
    return normalized;
  } finally {
    void ctx.close().catch(() => {});
  }
}

export function ExamListeningDeck({
  examId,
  group,
  question,
  showRuby,
  memo,
  onMemoChange,
  audioBaseUrl,
}: {
  examId: string;
  group: ExamGroup;
  question: ExamQuestion;
  showRuby: boolean;
  memo: string;
  onMemoChange: (value: string) => void;
  audioBaseUrl?: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wasPlayingRef = useRef(false);
  const [speed, setSpeed] = useState<number>(1.0);
  const [volume, setVolume] = useState<number>(1.0);
  const [muted, setMuted] = useState(false);
  const settingsRef = useRef({ speed, volume, muted });
  const [scriptOpen, setScriptOpen] = useState(false);
  const [audioError, setAudioError] = useState("");
  const [failedPrimarySrc, setFailedPrimarySrc] = useState<string | null>(null);
  const [waveform, setWaveform] = useState<{ src: string; peaks: number[] } | null>(null);
  const primarySrc = group.audioFile ? resolveExamAudioUrl(examId, group.audioFile, audioBaseUrl) : "";
  const fallbackSrc = group.audioFile ? resolveExamAudioUrl(examId, group.audioFile, "/exams/audio") : "";
  const audioSrc = failedPrimarySrc === primarySrc && fallbackSrc ? fallbackSrc : primarySrc;
  const fallbackDuration = group.audioDurationSeconds ?? 0;
  const [playback, setPlayback] = useState(() => ({
    src: audioSrc,
    playing: false,
    currentTime: 0,
    duration: fallbackDuration,
  }));
  const playing = playback.src === audioSrc ? playback.playing : false;
  const currentTime = playback.src === audioSrc ? playback.currentTime : 0;
  const duration = playback.src === audioSrc ? playback.duration : fallbackDuration;
  const peaks = waveform?.src === audioSrc ? waveform.peaks : (waveformCache.get(audioSrc) ?? fallbackPeaks);
  const totalDuration = Math.max(1, duration);
  const progressRatio = Math.max(0, Math.min(1, currentTime / totalDuration));
  const effectiveVolume = muted ? 0 : volume;

  useEffect(() => {
    settingsRef.current = { speed, volume, muted };
  }, [speed, volume, muted]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = volume;
    el.muted = muted;
  }, [volume, muted]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const { speed: s, volume: v, muted: m } = settingsRef.current;
    el.playbackRate = s;
    el.volume = v;
    el.muted = m;
    el.currentTime = 0;
    if (!wasPlayingRef.current || !audioSrc) {
      el.pause();
      return;
    }
    let cancelled = false;
    void el.play().catch(() => {
      if (cancelled) return;
      wasPlayingRef.current = false;
      setPlayback((prev) => (prev.src === audioSrc ? { ...prev, playing: false } : prev));
    });
    return () => { cancelled = true; };
  }, [audioSrc]);

  useEffect(() => {
    if (!audioSrc || waveformCache.has(audioSrc)) return;
    const controller = new AbortController();
    void decodeWaveformPeaks(audioSrc, controller.signal)
      .then((decoded) => {
        if (!controller.signal.aborted) setWaveform({ src: audioSrc, peaks: decoded });
      })
      .catch(() => {
        // Keep clean fallback bars if CORS or AudioContext decode is unavailable.
      });
    return () => controller.abort();
  }, [audioSrc]);

  function togglePlay() {
    const el = audioRef.current;
    if (!el) return;
    setAudioError("");
    if (el.paused) {
      void el.play().catch(() => setAudioError("音频未能自动播放，请再次点击播放或检查网络连接。"));
    } else {
      el.pause();
    }
  }

  function seek(seconds: number) {
    const el = audioRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(duration || el.duration || 0, seconds));
    el.currentTime = clamped;
    setPlayback((prev) => ({
      src: audioSrc,
      playing: prev.src === audioSrc ? prev.playing : false,
      currentTime: clamped,
      duration: prev.src === audioSrc ? prev.duration : fallbackDuration,
    }));
  }

  function handleWaveClick(e: MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    seek(ratio * totalDuration);
  }

  function handleWaveKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowLeft") { e.preventDefault(); seek(currentTime - 5); }
    else if (e.key === "ArrowRight") { e.preventDefault(); seek(currentTime + 5); }
  }

  return (
    <div className="exam-listening-deck">
      <div className="exam-radio-card">
        <div className="exam-radio-head">
          <span className="exam-radio-tag">
            <Volume2 size={13} /> {group.label} · {group.titleZh}
          </span>
          <div className="exam-radio-badges">
            {question.cueStart !== undefined && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                className="exam-cue-btn"
                onClick={() => seek(question.cueStart!)}
                title={`跳到本题录音位置（${formatDuration(Math.floor(question.cueStart))}）`}
              >
                <LocateFixed size={13} /> 定位本题
              </motion.button>
            )}
          </div>
        </div>

        <audio
          ref={audioRef}
          src={audioSrc}
          preload="metadata"
          onPlay={() => {
            wasPlayingRef.current = true;
            setPlayback((prev) => ({
              src: audioSrc,
              playing: true,
              currentTime: prev.src === audioSrc ? prev.currentTime : 0,
              duration: prev.src === audioSrc ? prev.duration : fallbackDuration,
            }));
          }}
          onPause={(e) => {
            if (e.currentTarget.readyState > 0) wasPlayingRef.current = false;
            setPlayback((prev) => ({
              src: audioSrc,
              playing: false,
              currentTime: prev.src === audioSrc ? prev.currentTime : 0,
              duration: prev.src === audioSrc ? prev.duration : fallbackDuration,
            }));
          }}
          onEnded={() => {
            wasPlayingRef.current = false;
            setPlayback((prev) => ({
              src: audioSrc,
              playing: false,
              currentTime: prev.src === audioSrc ? prev.currentTime : 0,
              duration: prev.src === audioSrc ? prev.duration : fallbackDuration,
            }));
          }}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            el.playbackRate = speed;
            const d = el.duration;
            const isPlaying = !el.paused && !el.ended;
            const currentPos = Math.floor(el.currentTime);
            if (Number.isFinite(d) && d > 0) {
              const rounded = Math.round(d);
              setPlayback((prev) => ({
                src: audioSrc,
                playing: prev.src === audioSrc ? prev.playing : isPlaying,
                currentTime: prev.src === audioSrc ? prev.currentTime : currentPos,
                duration: rounded,
              }));
            }
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            const nextTime = Math.floor(el.currentTime);
            const isPlaying = !el.paused && !el.ended;
            setPlayback((prev) => ({
              src: audioSrc,
              playing: isPlaying,
              currentTime: nextTime,
              duration: prev.src === audioSrc ? prev.duration : fallbackDuration,
            }));
          }}
          onError={() => {
            wasPlayingRef.current = false;
            setPlayback({ src: audioSrc, playing: false, currentTime: 0, duration: fallbackDuration });
            if (primarySrc && audioSrc !== fallbackSrc) {
              setFailedPrimarySrc(primarySrc);
              setAudioError("");
              return;
            }
            setAudioError("音频加载失败，请稍后重试。");
          }}
        />

        <div className="exam-radio-controls">
          <div className="exam-transport-group">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              className="exam-skip-icon-btn"
              onClick={() => seek(currentTime - 5)}
              title="后退 5 秒"
              aria-label="后退 5 秒"
            >
              <RotateCcw size={21} strokeWidth={1.9} />
              <span>5</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              className="exam-play-btn"
              onClick={togglePlay}
              aria-label={playing ? "暂停听力录音" : "播放听力录音"}
            >
              {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" style={{ marginLeft: 2 }} />}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              className="exam-skip-icon-btn"
              onClick={() => seek(currentTime + 5)}
              title="前进 5 秒"
              aria-label="前进 5 秒"
            >
              <RotateCw size={21} strokeWidth={1.9} />
              <span>5</span>
            </motion.button>
          </div>

          <div
            className="exam-wave-scrubber is-seekable"
            role="slider"
            tabIndex={0}
            aria-label="听力音频进度"
            aria-valuemin={0}
            aria-valuemax={totalDuration}
            aria-valuenow={Math.min(currentTime, totalDuration)}
            onClick={handleWaveClick}
            onKeyDown={handleWaveKeyDown}
          >
            <div className="exam-waveform" aria-hidden="true">
              {peaks.map((amp, i) => {
                const barRatio = (i + 0.5) / peaks.length;
                const played = barRatio <= progressRatio;
                return (
                  <span
                    key={i}
                    className={played ? "is-played" : ""}
                    style={{ height: `${Math.round(amp * 100)}%` }}
                  />
                );
              })}
            </div>
          </div>

          <span className="exam-radio-time">
            {formatDuration(currentTime)}<small>/{formatDuration(duration)}</small>
          </span>

          <div className="exam-radio-utilities">
            <label className="exam-speed-wrap" title="切换播放倍速">
              <Gauge size={14} className="exam-speed-icon" aria-hidden="true" />
              <select
                className="exam-speed-select"
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                aria-label="播放倍速"
              >
                {speeds.map((s) => (
                  <option key={s} value={s}>{s}x</option>
                ))}
              </select>
            </label>

            <div className="exam-volume-control">
              <button
                type="button"
                className="exam-vol-btn"
                onClick={() => setMuted((m) => !m)}
                aria-label={effectiveVolume === 0 ? "取消静音" : "静音"}
                title={effectiveVolume === 0 ? "取消静音" : "静音"}
              >
                {effectiveVolume === 0 ? <VolumeX size={15} /> : effectiveVolume < 0.5 ? <Volume1 size={15} /> : <Volume2 size={15} />}
              </button>
              <input
                type="range"
                className="exam-vol-slider"
                min={0}
                max={1}
                step={0.05}
                value={effectiveVolume}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setVolume(next);
                  setMuted(next === 0);
                }}
                aria-label="音量"
                title={`音量 ${Math.round(effectiveVolume * 100)}%`}
              />
            </div>
          </div>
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

      {/* Listening script reveal */}
      {question.script && (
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
