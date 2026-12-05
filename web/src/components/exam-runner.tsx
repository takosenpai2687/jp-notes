"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft, ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, Clock3,
  Coffee, Eye, EyeOff, Flag, Grid2X2, HelpCircle, Languages, LoaderCircle, LogOut, RotateCcw,
  Send, Sparkles, Star, Trophy, X, ZoomIn,
} from "lucide-react";
import { formatDuration } from "@/lib/models";
import {
  flattenExamQuestions, gradeExam, resolveExamAssetUrl, resolveExamPaperUrl,
} from "@/lib/exam-models";
import type {
  ExamAttempt, ExamGroup, ExamMode, ExamPaper, ExamQuestion, ExamSection, ExamUnit,
} from "@/lib/exam-models";
import {
  createFreshExamDraft, examDraftStorageKey, parseExamDraft,
} from "@/lib/exam-draft";
import type { ExamDraft } from "@/lib/exam-draft";
import { useApp } from "./app-provider";
import { CloudFriend, Modal } from "./ui";
import { ExamText } from "./exam-text";
import { ExamMarkSheet } from "./exam-mark-sheet";
import { ExamListeningDeck } from "./exam-listening-deck";
import { ExamResultReport } from "./exam-result-report";

const subscribe = () => () => {};
const useHydrated = () => useSyncExternalStore(subscribe, () => true, () => false);

function createDraftFromAttempt(paper: ExamPaper, attempt: ExamAttempt): ExamDraft {
  const base = createFreshExamDraft(paper, attempt.mode, attempt.sectionIds, false);
  return {
    ...base,
    id: attempt.id,
    answers: { ...attempt.answers },
    elapsedSecondsBySection: { ...base.elapsedSecondsBySection, ...attempt.sectionDurations },
  };
}

function loadOrCreateDraft(
  paper: ExamPaper,
  key: string,
  requestedMode: ExamMode,
  requestedSections: string[],
  requestedTimed: boolean,
  forceFresh: boolean,
  historicalAttempt?: ExamAttempt,
): { draft: ExamDraft; resumed: boolean } {
  if (historicalAttempt) {
    return { draft: createDraftFromAttempt(paper, historicalAttempt), resumed: false };
  }
  const fresh = createFreshExamDraft(paper, requestedMode, requestedSections, requestedTimed);
  if (typeof window === "undefined" || forceFresh) {
    if (typeof window !== "undefined" && forceFresh) {
      try { localStorage.setItem(key, JSON.stringify(fresh)); } catch {}
    }
    return { draft: fresh, resumed: false };
  }
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fresh));
      return { draft: fresh, resumed: false };
    }
    const parsed = parseExamDraft(raw, paper);
    if (parsed) return { draft: parsed, resumed: true };
  } catch {
    // fallback to fresh
  }
  return { draft: fresh, resumed: false };
}

interface ExamMeta {
  id: string;
  title: string;
  version: string;
}

const paperCache = new Map<string, ExamPaper>();
const paperInFlight = new Map<string, Promise<ExamPaper>>();

async function fetchPaperFromUrl(url: string, sameOrigin: boolean, cacheMode: RequestCache = "force-cache"): Promise<ExamPaper> {
  const res = await fetch(url, sameOrigin ? { cache: cacheMode, credentials: "same-origin" } : { cache: cacheMode });
  if (!res.ok) throw new Error(`试卷加载失败（HTTP ${res.status}）`);
  const data = (await res.json()) as { exam?: ExamPaper };
  if (!data?.exam || !Array.isArray(data.exam.sections)) {
    throw new Error("试卷数据格式异常");
  }
  return data.exam;
}

async function fetchVerifiedPaper(meta: ExamMeta, cdnUrl: string | undefined, fallbackUrl: string): Promise<ExamPaper> {
  if (cdnUrl) {
    try {
      const first = await fetchPaperFromUrl(cdnUrl, false, "force-cache");
      if (first.version === meta.version) return first;
      // Stale cached CDN copy (e.g. old CRLF hash cached before normalization) — bust browser cache once.
      const refreshed = await fetchPaperFromUrl(cdnUrl, false, "reload");
      if (refreshed.version === meta.version) return refreshed;
    } catch {
      // Fall through to same-origin API fallback.
    }
  }
  return fetchPaperFromUrl(fallbackUrl, true, "no-cache");
}

function loadExamPaperClient(meta: ExamMeta, cnCdnBaseUrl?: string): Promise<ExamPaper> {
  const cacheKey = `${meta.id}:${meta.version}`;
  const cached = paperCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  const existing = paperInFlight.get(cacheKey);
  if (existing) return existing;
  const fallbackUrl = resolveExamPaperUrl(meta.id, meta.version);
  const cdnUrl = cnCdnBaseUrl ? resolveExamPaperUrl(meta.id, meta.version, cnCdnBaseUrl) : undefined;
  const req = fetchVerifiedPaper(meta, cdnUrl, fallbackUrl)
    .then((loaded) => {
      paperCache.set(cacheKey, loaded);
      return loaded;
    })
    .finally(() => {
      if (paperInFlight.get(cacheKey) === req) paperInFlight.delete(cacheKey);
    });
  paperInFlight.set(cacheKey, req);
  return req;
}

export function ExamRunner({
  paper: initialPaper,
  examMeta,
  initialMode,
  initialTimed = false,
  initialAttemptId,
  initialSections,
  forceFresh,
  audioBaseUrl,
}: {
  paper?: ExamPaper;
  examMeta: ExamMeta;
  initialMode: ExamMode;
  initialTimed?: boolean;
  initialAttemptId?: string;
  initialSections: string[];
  forceFresh: boolean;
  audioBaseUrl?: string;
}) {
  const { user, progress, loading, cnCdnBaseUrl } = useApp();
  const hydrated = useHydrated();
  const scope = user?.id ?? "guest";
  const cacheKey = `${examMeta.id}:${examMeta.version}`;
  const [loadedState, setLoadedState] = useState<{ key: string; paper?: ExamPaper; error?: string }>(() => ({
    key: cacheKey,
    paper: initialPaper ?? paperCache.get(cacheKey),
  }));
  const [reloadTick, setReloadTick] = useState(0);
  const paper = initialPaper ?? (loadedState.key === cacheKey ? loadedState.paper : paperCache.get(cacheKey));
  const loadError = loadedState.key === cacheKey ? loadedState.error : undefined;

  useEffect(() => {
    if (paper) return;
    let active = true;
    void loadExamPaperClient({ id: examMeta.id, title: examMeta.title, version: examMeta.version }, cnCdnBaseUrl)
      .then((fetched) => {
        if (active) setLoadedState({ key: cacheKey, paper: fetched });
      })
      .catch((err: unknown) => {
        if (active) {
          setLoadedState({
            key: cacheKey,
            error: err instanceof Error ? err.message : "试卷加载失败，请稍后重试。",
          });
        }
      });
    return () => { active = false; };
  }, [paper, examMeta.id, examMeta.title, examMeta.version, cnCdnBaseUrl, cacheKey, reloadTick]);

  if (!paper) {
    if (loadError) {
      return (
        <div className="empty-state" role="alert">
          <h2>试卷拆封失败</h2>
          <p>{loadError}</p>
          <button
            type="button"
            className="button primary"
            onClick={() => {
              setLoadedState({ key: cacheKey });
              setReloadTick((t) => t + 1);
            }}
          >
            重新加载试卷
          </button>
        </div>
      );
    }
    return (
      <div className="loading-panel" role="status">
        <span className="loading-cloud" /> 正在拆封 {examMeta.title} 试卷袋…
      </div>
    );
  }

  const historicalAttempt = initialAttemptId
    ? (progress.examAttempts ?? []).find((a) => a.id === initialAttemptId && a.examId === paper.id)
    : undefined;

  if (initialAttemptId && (!hydrated || (loading && !historicalAttempt))) {
    return (
      <div className="loading-panel" role="status">
        <span className="loading-cloud" /> 正在读取这次远征的复盘记录…
      </div>
    );
  }

  if (initialAttemptId && !historicalAttempt) {
    return (
      <div className="empty-state">
        <h2>没有找到这次远征记录</h2>
        <p>这条记录可能属于其他账号，或仅保存在原浏览器中。</p>
        <div className="exam-empty-actions">
          <Link href="/records" prefetch={false} className="button primary">
            <ArrowLeft size={16} /> 返回学习足迹
          </Link>
          <Link href={`/exams?level=${paper.level}`} prefetch={false} className="button secondary">
            去 {paper.level} 远征大厅
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ExamSession
      key={`${paper.id}-${scope}-${initialAttemptId ?? (forceFresh ? `fresh-${initialTimed}` : "resume")}`}
      paper={paper}
      scope={scope}
      initialMode={initialMode}
      initialTimed={initialTimed}
      initialSections={initialSections}
      forceFresh={forceFresh}
      historicalAttempt={historicalAttempt}
      audioBaseUrl={audioBaseUrl}
    />
  );
}

function ExamSession({
  paper,
  scope,
  initialMode,
  initialTimed,
  initialSections,
  forceFresh,
  historicalAttempt,
  audioBaseUrl,
}: {
  paper: ExamPaper;
  scope: string;
  initialMode: ExamMode;
  initialTimed: boolean;
  initialSections: string[];
  forceFresh: boolean;
  historicalAttempt?: ExamAttempt;
  audioBaseUrl?: string;
}) {
  const router = useRouter();
  const { recordExamAttempt, user, notify, cnCdnBaseUrl } = useApp();
  const assetFolder = paper.session ?? paper.year;
  const assetSrc = useCallback(
    (filename: string) => resolveExamAssetUrl(paper.level, assetFolder, filename, cnCdnBaseUrl),
    [paper.level, assetFolder, cnCdnBaseUrl],
  );
  const assetFallbackSrc = useCallback(
    (filename: string) => resolveExamAssetUrl(paper.level, assetFolder, filename),
    [paper.level, assetFolder],
  );
  const handleAssetError = useCallback((filename: string) => (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fallbackApplied === "1") return;
    img.dataset.fallbackApplied = "1";
    img.src = assetFallbackSrc(filename);
  }, [assetFallbackSrc]);
  const reducedMotion = useReducedMotion();
  const hydrated = useHydrated();
  const storageKey = examDraftStorageKey(scope, paper.id);
  useEffect(() => {
    document.title = `${paper.title} · tako-jp`;
  }, [paper.title]);

  const [boot] = useState(() =>
    loadOrCreateDraft(paper, storageKey, initialMode, initialSections, initialTimed, forceFresh, historicalAttempt),
  );
  const [draft, setDraft] = useState<ExamDraft>(boot.draft);
  const draftRef = useRef<ExamDraft>(boot.draft);
  const [result, setResult] = useState<ExamAttempt | null>(historicalAttempt ?? null);
  const isHistoricalReview = !!historicalAttempt && result?.id === historicalAttempt.id;
  const [reviewing, setReviewing] = useState(false);
  const [reviewWrongOnly, setReviewWrongOnly] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [exiting, setExiting] = useState(false);
  const [overtimeDismissed, setOvertimeDismissed] = useState(false);
  const [showRuby, setShowRuby] = useState(true);
  const [verticalText, setVerticalText] = useState(true);
  const [practiceInstantCheck, setPracticeInstantCheck] = useState(false);
  const [activeAnchor, setActiveAnchor] = useState<string | null>(null);
  const [activeFootnote, setActiveFootnote] = useState<{ id: number; term: string; definition: string } | null>(null);
  const [zoomImage, setZoomImage] = useState<{ src: string; alt: string } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [exampleOpen, setExampleOpen] = useState(false);
  const passagePaneRef = useRef<HTMLDivElement>(null);

  const persistDraft = useCallback((next: ExamDraft) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ...next, savedAt: Date.now() }));
    } catch {
      // storage full or restricted
    }
  }, [storageKey]);

  const updateDraft = useCallback((updater: (prev: ExamDraft) => ExamDraft, immediatePersist = true) => {
    const next = { ...updater(draftRef.current), savedAt: Date.now() };
    draftRef.current = next;
    setDraft(next);
    if (immediatePersist && !result) {
      persistDraft(next);
    }
  }, [persistDraft, result]);

  const activeSections = useMemo(
    () => paper.sections.filter((s) => draft.sectionIds.includes(s.id)),
    [paper.sections, draft.sectionIds],
  );
  const activeSection: ExamSection = activeSections[Math.min(draft.sectionIndex, activeSections.length - 1)] ?? paper.sections[0];
  const isLastSection = draft.sectionIndex >= activeSections.length - 1;

  const getReviewableQuestions = useCallback(
    (sec: ExamSection, onlyWrong: boolean, answers: Record<string, number | null>) => {
      const list: { group: ExamGroup; unit: ExamUnit; question: ExamQuestion }[] = [];
      for (const group of sec.groups) {
        for (const unit of group.units) {
          for (const question of unit.questions) {
            if (onlyWrong && (answers[question.key] ?? null) === question.answer) {
              continue;
            }
            list.push({ group, unit, question });
          }
        }
      }
      return list;
    },
    [],
  );

  // Flatten current section's questions (filtered to wrong/blank when reviewing wrong-only)
  const sectionQuestions = useMemo(
    () => getReviewableQuestions(activeSection, reviewing && reviewWrongOnly, draft.answers),
    [getReviewableQuestions, activeSection, reviewing, reviewWrongOnly, draft.answers],
  );

  const prevReviewSectionIdx = useMemo(() => {
    if (!reviewing) return -1;
    for (let i = draft.sectionIndex - 1; i >= 0; i--) {
      if (getReviewableQuestions(activeSections[i], reviewWrongOnly, draft.answers).length > 0) {
        return i;
      }
    }
    return -1;
  }, [reviewing, draft.sectionIndex, activeSections, getReviewableQuestions, reviewWrongOnly, draft.answers]);

  const nextReviewSectionIdx = useMemo(() => {
    if (!reviewing) return -1;
    for (let i = draft.sectionIndex + 1; i < activeSections.length; i++) {
      if (getReviewableQuestions(activeSections[i], reviewWrongOnly, draft.answers).length > 0) {
        return i;
      }
    }
    return -1;
  }, [reviewing, draft.sectionIndex, activeSections, getReviewableQuestions, reviewWrongOnly, draft.answers]);

  const currentIdx = Math.max(0, sectionQuestions.findIndex((item) => item.question.key === draft.questionKey));
  const current = sectionQuestions[currentIdx] ?? sectionQuestions[0];
  const flaggedSet = useMemo(() => new Set(draft.flagged), [draft.flagged]);

  const allFlat = useMemo(() => flattenExamQuestions(paper, draft.sectionIds), [paper, draft.sectionIds]);
  const totalAnswered = allFlat.filter((item) => (draft.answers[item.question.key] ?? null) !== null).length;
  const sectionFlat = useMemo(() => flattenExamQuestions(paper, [activeSection.id]), [paper, activeSection.id]);
  const sectionAnswered = sectionFlat.filter((item) => (draft.answers[item.question.key] ?? null) !== null).length;

  const remainingSeconds = draft.remainingSecondsBySection[activeSection.id] ?? activeSection.durationMinutes * 60;
  const elapsedSeconds = draft.elapsedSecondsBySection[activeSection.id] ?? 0;

  // Save attempt to account / guest storage
  const saveAttempt = useCallback(async (attempt: ExamAttempt) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError("");
    try {
      await recordExamAttempt(attempt);
      setSaved(true);
      try { localStorage.removeItem(storageKey); } catch {}
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "成绩保存失败，请点击重试。");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [recordExamAttempt, storageKey]);

  const submitExam = useCallback(() => {
    setConfirmOpen(false);
    const cur = draftRef.current;
    const totalDuration = Object.values(cur.elapsedSecondsBySection).reduce((a, b) => a + b, 0);
    const attempt = gradeExam(paper, {
      id: cur.id,
      examId: paper.id,
      version: paper.version,
      mode: cur.mode,
      sectionIds: cur.sectionIds,
      answers: cur.answers,
      sectionDurations: cur.elapsedSecondsBySection,
      durationSeconds: Math.max(1, totalDuration),
      completedAt: new Date().toISOString(),
    });
    setResult(attempt);
    setReviewing(false);
    setReviewWrongOnly(false);
    void saveAttempt(attempt);
    window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" });
  }, [paper, saveAttempt, reducedMotion]);

  const advanceToNextSectionOrBreak = useCallback(() => {
    setConfirmOpen(false);
    if (isLastSection) {
      submitExam();
    } else {
      updateDraft((prev) => ({ ...prev, sectionBreakPending: true }));
    }
  }, [isLastSection, submitExam, updateDraft]);

  const startNextSection = useCallback(() => {
    updateDraft((prev) => {
      const nextIdx = Math.min(activeSections.length - 1, prev.sectionIndex + 1);
      const nextSec = activeSections[nextIdx];
      const firstKey = nextSec?.groups[0]?.units[0]?.questions[0]?.key ?? prev.questionKey;
      return {
        ...prev,
        sectionIndex: nextIdx,
        questionKey: firstKey,
        sectionBreakPending: false,
      };
    });
    window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" });
  }, [activeSections, updateDraft, reducedMotion]);

  // Warm up the /exams hub route in background so Save & Exit navigates immediately
  useEffect(() => {
    if (result) return;
    const timer = setTimeout(() => {
      router.prefetch(`/exams?level=${paper.level}`);
    }, 1200);
    return () => clearTimeout(timer);
  }, [router, paper.level, result]);

  // Countdown / Elapsed timer tick (never force-exits on overtime)
  useEffect(() => {
    if (result || draft.sectionBreakPending || exiting) return;
    let tickCount = 0;
    const timer = setInterval(() => {
      tickCount += 1;
      const cur = draftRef.current;
      const secId = cur.sectionIds[Math.min(cur.sectionIndex, cur.sectionIds.length - 1)];
      const prevRem = cur.remainingSecondsBySection[secId] ?? 0;
      const prevElap = cur.elapsedSecondsBySection[secId] ?? 0;
      const nextRem = cur.timed ? Math.max(0, prevRem - 1) : prevRem;
      const next: ExamDraft = {
        ...cur,
        remainingSecondsBySection: { ...cur.remainingSecondsBySection, [secId]: nextRem },
        elapsedSecondsBySection: { ...cur.elapsedSecondsBySection, [secId]: prevElap + 1 },
        savedAt: Date.now(),
      };
      draftRef.current = next;
      setDraft(next);
      if (tickCount % 5 === 0) persistDraft(next);
      if (cur.timed && nextRem === 0 && prevRem > 0) {
        setOvertimeDismissed(false);
        notify("本科目段已超出官方规定时间，不必担心，系统不会强制交卷，你可以继续从容作答。");
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [result, draft.sectionBreakPending, exiting, persistDraft, notify]);

  // Flush draft on page hide / tab close so user never loses mid-exam progress
  useEffect(() => {
    if (result) return;
    function flush() {
      persistDraft(draftRef.current);
    }
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [persistDraft, result]);

  const chooseOption = useCallback((question: ExamQuestion, optionIndex: number, allowErase = true) => {
    if (result) return;
    updateDraft((prev) => {
      const currentAns = prev.answers[question.key] ?? null;
      const nextAns = allowErase && currentAns === optionIndex ? null : optionIndex;
      return {
        ...prev,
        answers: { ...prev.answers, [question.key]: nextAns },
      };
    });
  }, [result, updateDraft]);

  const toggleFlag = useCallback((questionKey: string) => {
    if (result) return;
    updateDraft((prev) => {
      const exists = prev.flagged.includes(questionKey);
      return {
        ...prev,
        flagged: exists ? prev.flagged.filter((k) => k !== questionKey) : [...prev.flagged, questionKey],
      };
    });
  }, [result, updateDraft]);

  const jumpToQuestion = useCallback((questionKey: string) => {
    setActiveAnchor(null);
    setActiveFootnote(null);
    updateDraft((prev) => ({ ...prev, questionKey }));
    setSheetOpen(false);
  }, [updateDraft]);

  const switchToSection = useCallback((sIdx: number, position: "first" | "last" = "first") => {
    const sec = activeSections[sIdx];
    if (!sec) return;
    setActiveAnchor(null);
    setActiveFootnote(null);
    setSheetOpen(false);
    const list = getReviewableQuestions(sec, reviewing && reviewWrongOnly, draftRef.current.answers);
    const picked = position === "last" ? list[list.length - 1] : list[0];
    const fallbackKey = sec.groups[0]?.units[0]?.questions[0]?.key ?? "";
    const targetKey = picked?.question.key ?? fallbackKey;
    updateDraft((prev) => ({ ...prev, sectionIndex: sIdx, questionKey: targetKey }), !result);
    window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" });
  }, [activeSections, getReviewableQuestions, reviewing, reviewWrongOnly, updateDraft, result, reducedMotion]);

  const moveBy = useCallback((delta: number) => {
    if (!sectionQuestions.length) return;
    if (delta > 0 && currentIdx >= sectionQuestions.length - 1) {
      if (reviewing && nextReviewSectionIdx !== -1) {
        switchToSection(nextReviewSectionIdx, "first");
      }
      return;
    }
    if (delta < 0 && currentIdx <= 0) {
      if (reviewing && prevReviewSectionIdx !== -1) {
        switchToSection(prevReviewSectionIdx, "last");
      }
      return;
    }
    const nextIdx = Math.min(sectionQuestions.length - 1, Math.max(0, currentIdx + delta));
    const target = sectionQuestions[nextIdx];
    if (target) jumpToQuestion(target.question.key);
  }, [sectionQuestions, currentIdx, reviewing, nextReviewSectionIdx, prevReviewSectionIdx, switchToSection, jumpToQuestion]);

  // Star-ordering magnetic slot interaction
  const handleStarTileClick = useCallback((question: ExamQuestion, optionIdx: number) => {
    if (result) return;
    updateDraft((prev) => {
      const currentSlots = prev.starPlacements[question.key] ?? [null, null, null, null];
      const existingPos = currentSlots.indexOf(optionIdx);
      const nextSlots = [...currentSlots];
      if (existingPos !== -1) {
        nextSlots[existingPos] = null;
      } else {
        const emptyPos = nextSlots.indexOf(null);
        if (emptyPos === -1) return prev;
        nextSlots[emptyPos] = optionIdx;
      }
      const starPos = question.starIndex ?? 2;
      const starAnswer = nextSlots[starPos] ?? null;
      return {
        ...prev,
        starPlacements: { ...prev.starPlacements, [question.key]: nextSlots },
        answers: { ...prev.answers, [question.key]: starAnswer },
      };
    });
  }, [result, updateDraft]);

  const handleStarSlotRemove = useCallback((question: ExamQuestion, slotIdx: number) => {
    if (result) return;
    updateDraft((prev) => {
      const currentSlots = prev.starPlacements[question.key] ?? [null, null, null, null];
      if (currentSlots[slotIdx] === null) return prev;
      const nextSlots = [...currentSlots];
      nextSlots[slotIdx] = null;
      const starPos = question.starIndex ?? 2;
      return {
        ...prev,
        starPlacements: { ...prev.starPlacements, [question.key]: nextSlots },
        answers: { ...prev.answers, [question.key]: nextSlots[starPos] ?? null },
      };
    });
  }, [result, updateDraft]);

  const resetStarSlots = useCallback((question: ExamQuestion) => {
    if (result) return;
    updateDraft((prev) => ({
      ...prev,
      starPlacements: { ...prev.starPlacements, [question.key]: [null, null, null, null] },
      answers: { ...prev.answers, [question.key]: null },
    }));
  }, [result, updateDraft]);

  const handleSaveAndExit = useCallback(() => {
    if (exiting) return;
    setExiting(true);
    persistDraft(draftRef.current);
    setExitOpen(false);
    notify("已保存本次真题进度与计时，随时可以从远征大厅继续。");
    router.push(`/exams?level=${paper.level}`);
  }, [exiting, persistDraft, notify, router, paper.level]);

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!current || sheetOpen || confirmOpen || exitOpen || !!zoomImage || (result && !reviewing) || draft.sectionBreakPending) return;
      if (event.target instanceof HTMLElement && (event.target.closest('input, textarea, select, [role="dialog"]') || event.target.isContentEditable)) return;
      if (/^[1-4]$/.test(event.key) && !result) {
        const opt = Number(event.key) - 1;
        if (opt < current.question.options.length) {
          event.preventDefault();
          chooseOption(current.question, opt, false);
        }
      }
      if (event.key === "ArrowLeft") { event.preventDefault(); moveBy(-1); }
      if (event.key === "ArrowRight") { event.preventDefault(); moveBy(1); }
      if ((event.key === "f" || event.key === "F") && !result) {
        event.preventDefault();
        toggleFlag(current.question.key);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, sheetOpen, confirmOpen, exitOpen, zoomImage, result, reviewing, draft.sectionBreakPending, chooseOption, moveBy, toggleFlag]);

  function focusPassageAnchor(anchorId: string) {
    setActiveAnchor(anchorId);
    const node = passagePaneRef.current?.querySelector<HTMLElement>(`[data-exam-anchor="${anchorId}"]`);
    node?.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "center" });
  }

  function handleRestart() {
    const fresh = createFreshExamDraft(paper, draft.mode, draft.sectionIds, draft.timed);
    draftRef.current = fresh;
    setDraft(fresh);
    persistDraft(fresh);
    setResult(null);
    setReviewing(false);
    setReviewWrongOnly(false);
    setOvertimeDismissed(false);
    setSaved(false);
    setSaveError("");
  }

  function enterReview(onlyWrong: boolean) {
    setReviewing(true);
    setReviewWrongOnly(onlyWrong);
    // Find first matching section & question
    for (let sIdx = 0; sIdx < activeSections.length; sIdx++) {
      const sec = activeSections[sIdx];
      const qs = sec.groups.flatMap((g) => g.units.flatMap((u) => u.questions));
      const match = onlyWrong
        ? qs.find((q) => (draftRef.current.answers[q.key] ?? null) !== q.answer)
        : qs[0];
      if (match) {
        updateDraft((prev) => ({ ...prev, sectionIndex: sIdx, questionKey: match.key }), false);
        break;
      }
    }
  }

  if (!hydrated) {
    return (
      <div className="loading-panel" role="status">
        <span className="loading-cloud" /> 正在拆封 {paper.title} 试卷袋…
      </div>
    );
  }

  // Result view
  if (result && !reviewing) {
    return (
      <div className="exam-runner-page">
        <ExamResultReport
          paper={paper}
          attempt={result}
          saving={saving}
          saved={saved}
          saveError={saveError}
          isLoggedIn={!!user}
          isHistoricalReview={isHistoricalReview}
          onRetrySave={() => void saveAttempt(result)}
          onReview={enterReview}
          onRestart={handleRestart}
        />
      </div>
    );
  }

  // Mid-section CloudFriend Tea Break screen
  if (draft.sectionBreakPending && !result) {
    const nextSec = activeSections[draft.sectionIndex + 1];
    return (
      <div className="exam-runner-page">
        <motion.section
          className="exam-break-card"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="exam-break-mascot">
            <CloudFriend />
            <span className="exam-break-tea"><Coffee size={18} /> ちょっと一息</span>
          </div>
          <p className="eyebrow">第 {draft.sectionIndex + 1} 科目段已完成</p>
          <h2>{activeSection.titleZh} · 交卷封袋！</h2>
          <p className="muted">
            本段已涂卡 <strong>{sectionAnswered} / {sectionFlat.length}</strong> 题，用时 {formatDuration(elapsedSeconds)}（官方规定 {activeSection.durationMinutes} 分钟）。
            深呼吸一下，准备好就开启下一袋试卷吧。
          </p>
          {nextSec && (
            <div className="exam-break-next">
              <span>下一科目段</span>
              <strong>{nextSec.titleZh}（{nextSec.title}）</strong>
              <small>
                {draft.timed ? `官方限时 ${nextSec.durationMinutes} 分钟（超时不强制交卷）` : `不限时模式（官方规定 ${nextSec.durationMinutes} 分钟）`}
                {" · "}共 {flattenExamQuestions(paper, [nextSec.id]).length} 题
                {nextSec.isListening ? " · 请佩戴耳机并调好音量" : ""}
              </small>
            </div>
          )}
          <div className="exam-break-actions">
            <button type="button" className="button primary exam-btn-warm" onClick={startNextSection} disabled={exiting}>
              拆封下一段试卷 <ArrowRight size={17} />
            </button>
            <button type="button" className="button secondary" onClick={handleSaveAndExit} disabled={exiting}>
              {exiting ? <><LoaderCircle size={16} className="spin" /> 正在返回大厅…</> : <><LogOut size={16} /> 先保存进度休息一下</>}
            </button>
          </div>
        </motion.section>
      </div>
    );
  }

  const officialSeconds = activeSection.durationMinutes * 60;
  const isOvertime = elapsedSeconds > officialSeconds;
  const overtimeSeconds = Math.max(0, elapsedSeconds - officialSeconds);
  const timerUrgency = draft.timed
    ? remainingSeconds === 0 || isOvertime
      ? "warn"
      : remainingSeconds <= 180
        ? "danger"
        : remainingSeconds <= 600
          ? "warn"
          : "calm"
    : isOvertime
      ? "warn"
      : "calm";

  const hasPassage = !!current?.unit.passage;
  const selectedAns = current ? (draft.answers[current.question.key] ?? null) : null;

  // Filled cloze slots for current passage
  const clozeFilledSlots: Record<string, string | null> = {};
  if (current?.group.kind === "cloze-passage") {
    for (const q of current.unit.questions) {
      const picked = draft.answers[q.key] ?? null;
      clozeFilledSlots[q.number] = picked !== null ? q.options[picked] : null;
    }
  }

  const currentStarSlots = current?.group.kind === "star-ordering"
    ? (draft.starPlacements[current.question.key] ?? [null, null, null, null])
    : null;
  const starAllFilled = currentStarSlots ? currentStarSlots.every((x) => x !== null) : true;
  const starUsedKeyboardDirect = currentStarSlots ? (selectedAns !== null && currentStarSlots.every((x) => x === null)) : false;
  const revealFeedback = reviewing || (practiceInstantCheck && selectedAns !== null && (starAllFilled || starUsedKeyboardDirect));

  return (
    <div className="exam-runner-page">
      <title>{`${paper.title} · tako-jp`}</title>

      {/* Top Exam Header Bar */}
      <header className="exam-topbar">
        <div className="exam-topbar-left">
          {reviewing ? (
            <>
              <button type="button" className="back-link exam-back-btn" onClick={() => setReviewing(false)}>
                <ArrowLeft size={16} /> 返回成绩单
              </button>
              {isHistoricalReview && (
                <Link href="/records" prefetch={false} className="back-link exam-back-btn">
                  返回足迹
                </Link>
              )}
            </>
          ) : (
            <button
              type="button"
              className="back-link exam-back-btn"
              onClick={() => {
                router.prefetch(`/exams?level=${paper.level}`);
                setExitOpen(true);
              }}
              disabled={exiting}
            >
              {exiting ? <><LoaderCircle size={15} className="spin" /> 返回中…</> : <><LogOut size={15} /> 保存并退出</>}
            </button>
          )}
          <div className="exam-title-block">
            <span className="exam-mode-badge">
              {reviewing
                ? isHistoricalReview ? "历史复盘" : "复盘模式"
                : `${draft.mode === "mock" ? "全真远征" : "分部训练"} · ${draft.timed ? "限时" : "不限时"}`}
            </span>
            <h1>{paper.title}</h1>
            <small>{activeSection.titleZh}</small>
          </div>
        </div>

        <div className="exam-topbar-right">
          <button
            type="button"
            className={`exam-tool-pill${showRuby ? " is-on" : ""}`}
            onClick={() => setShowRuby((v) => !v)}
            title="切换振假名显示"
          >
            <Languages size={14} /> 振假名 {showRuby ? "开" : "关"}
          </button>

          {!reviewing && (
            <button
              type="button"
              className={`exam-tool-pill${practiceInstantCheck ? " is-on" : ""}`}
              onClick={() => setPracticeInstantCheck((v) => !v)}
              title="选完立即核对正误"
            >
              {practiceInstantCheck ? <Eye size={14} /> : <EyeOff size={14} />}
              即选即查
            </button>
          )}

          {reviewing && result ? (
            <div className="exam-timer-pill tone-calm" aria-label="本段实际用时与官方规定时长">
              <Clock3 size={15} />
              <span>
                用时 {formatDuration(result.sectionDurations[activeSection.id] ?? 0)}
                <small> / 规定 {activeSection.durationMinutes}分</small>
              </span>
            </div>
          ) : (
            <div className={`exam-timer-pill tone-${timerUrgency}`} aria-label="考试计时">
              <Clock3 size={16} />
              {draft.timed ? (
                remainingSeconds > 0 ? (
                  <span>剩余 {formatDuration(remainingSeconds)}<small> / {activeSection.durationMinutes}分</small></span>
                ) : (
                  <span>已超时 +{formatDuration(overtimeSeconds)}<small> · 规定 {activeSection.durationMinutes}分</small></span>
                )
              ) : (
                <span>已用 {formatDuration(elapsedSeconds)}<small> / 规定 {activeSection.durationMinutes}分</small></span>
              )}
            </div>
          )}

          <button type="button" className="exam-sheet-mobile-btn" onClick={() => setSheetOpen(true)}>
            <Grid2X2 size={16} /> 答题卡 ({sectionAnswered}/{sectionFlat.length})
          </button>
        </div>
      </header>

      {/* Gentle non-blocking overtime notice in timed mode */}
      {!reviewing && draft.timed && remainingSeconds === 0 && !overtimeDismissed && (
        <div className="exam-overtime-banner" role="status">
          <Clock3 size={17} />
          <span>
            <strong>已超出 {paper.year} 年 {paper.level} 官方规定时长（{activeSection.durationMinutes} 分钟）</strong>
            ：不必担心，系统不会强制交卷或退出，你可以继续从容作答，完成后手动交卷即可。
          </span>
          <button type="button" onClick={() => setOvertimeDismissed(true)} aria-label="关闭超时提示">
            <X size={15} />
          </button>
        </div>
      )}

      {/* Section Stepper (clickable in review or practice mode; progress indicator in mock mode) */}
      {activeSections.length > 1 && (
        <div className="exam-section-stepper" role="tablist" aria-label="考试科目段">
          {activeSections.map((sec, sIdx) => {
            const isCurrent = sIdx === draft.sectionIndex;
            const canSwitch = reviewing || draft.mode === "practice";
            return (
              <button
                key={sec.id}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                disabled={!canSwitch && !isCurrent}
                onClick={() => {
                  if (!canSwitch) return;
                  switchToSection(sIdx, "first");
                }}
                className={`exam-step-tab${isCurrent ? " is-current" : ""}${sIdx < draft.sectionIndex ? " is-done" : ""}`}
              >
                <span>{sIdx + 1}</span>
                <b>{sec.titleZh}</b>
              </button>
            );
          })}
        </div>
      )}

      {boot.resumed && !result && (
        <p className="resume-notice exam-resume-notice">
          <Check size={14} /> 已为你接上上次保存的远征进度（涂卡、存疑标记、便签与计时都还在）。
        </p>
      )}

      {reviewing && (
        <div className="review-banner exam-review-banner">
          <div>
            <BookOpen size={17} />
            <span>
              正在复盘 {activeSection.titleZh}
              {reviewWrongOnly ? "（仅显示错题与留白）" : "（全部题目）"}
            </span>
          </div>
          <div className="exam-review-banner-actions">
            <button type="button" onClick={() => setReviewWrongOnly((v) => !v)}>
              {reviewWrongOnly ? "显示全部题目" : "只看错题与留白"}
            </button>
            <button type="button" onClick={() => setReviewing(false)}>
              返回成绩单 <Trophy size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Main Exam Layout: Question/Split Area + Sticky Mark Sheet */}
      {!current ? (
        <div className="empty-state">
          <h2>本科目段全部答对！</h2>
          <p>当前筛选下没有错题或留白，试试切换其他科目段或查看全部题目。</p>
          <div className="exam-empty-actions">
            <button type="button" className="button secondary" onClick={() => setReviewWrongOnly(false)}>
              查看本段全部题目
            </button>
            {nextReviewSectionIdx !== -1 && (
              <button
                type="button"
                className="button primary exam-btn-warm"
                onClick={() => switchToSection(nextReviewSectionIdx, "first")}
              >
                下一部分：{activeSections[nextReviewSectionIdx]?.titleZh} <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className={`exam-workspace${hasPassage ? " has-passage" : ""}`}>
          <div className="exam-stage">
            {/* Mondai Group Header + Collapsible Example */}
            <div className="exam-group-bar">
              <div>
                <span className="exam-group-badge">{current.group.label} · {current.group.titleZh}</span>
                <p className="exam-group-instruction" lang="ja">
                  <ExamText text={current.group.instruction} showRuby={showRuby} />
                </p>
              </div>
              {current.group.example && (
                <button
                  type="button"
                  className="exam-example-btn"
                  onClick={() => setExampleOpen((o) => !o)}
                  aria-expanded={exampleOpen}
                >
                  <HelpCircle size={14} /> {exampleOpen ? "收起例题" : "查看例题"}
                </button>
              )}
            </div>

            <AnimatePresence>
              {exampleOpen && current.group.example && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="exam-example-drawer"
                >
                  <div className="exam-example-inner" lang="ja">
                    <strong>{current.group.example.label ?? "れい（官方例题）"}</strong>
                    {current.group.example.stem && (
                      <p><ExamText text={current.group.example.stem} showRuby={showRuby} /></p>
                    )}
                    {current.group.example.dialogue && (
                      <div className="exam-dialogue">
                        {current.group.example.dialogue.map((d, i) => (
                          <p key={i}><b>{d.speaker}</b> <ExamText text={d.text} showRuby={showRuby} /></p>
                        ))}
                      </div>
                    )}
                    {current.group.example.image && (
                      <img
                        src={assetSrc(current.group.example.image)}
                        onError={handleAssetError(current.group.example.image)}
                        alt="例题插图"
                        className="exam-example-img"
                      />
                    )}
                    {current.group.example.options && (
                      <div className="exam-example-options">
                        {current.group.example.options.map((opt, idx) => (
                          <span key={idx} className={idx === current.group.example?.answer ? "is-ans" : ""}>
                            {idx + 1}. <ExamText text={opt} showRuby={showRuby} />
                          </span>
                        ))}
                      </div>
                    )}
                    <small>官方示例答案：选项 {current.group.example.answer + 1}</small>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Listening Deck (when in listening section) */}
            {activeSection.isListening && (
              <ExamListeningDeck
                examId={paper.id}
                group={current.group}
                question={current.question}
                showRuby={showRuby}
                memo={draft.memos[current.question.key] ?? ""}
                onMemoChange={(val) =>
                  updateDraft((prev) => ({ ...prev, memos: { ...prev.memos, [current.question.key]: val } }))
                }
                audioBaseUrl={audioBaseUrl}
              />
            )}

            {/* Split Workbench (Passage on Left + Question Card on Right) OR Single Question Card */}
            <div className={hasPassage ? "exam-split-grid" : "exam-single-grid"}>
              {hasPassage && current.unit.passage && (
                <aside
                  ref={passagePaneRef}
                  className={`exam-passage-pane style-${current.unit.passage.style}${current.unit.passage.writingMode === "vertical" && verticalText ? " is-vertical" : ""}`}
                  aria-label="阅读材料"
                >
                  <div className="exam-passage-header">
                    <span><BookOpen size={14} /> 読解・文章材料</span>
                    {current.unit.passage.writingMode === "vertical" && (
                      <button type="button" className="exam-tool-pill" onClick={() => setVerticalText((v) => !v)}>
                        {verticalText ? "切换横排" : "还原竖排"}
                      </button>
                    )}
                    {current.unit.passage.image && (
                      <button
                        type="button"
                        className="exam-tool-pill"
                        onClick={() => setZoomImage({
                          src: assetSrc(current.unit.passage!.image!),
                          alt: current.unit.passage!.imageAlt ?? "阅读材料图",
                        })}
                      >
                        <ZoomIn size={14} /> 放大原图
                      </button>
                    )}
                  </div>

                  <div className="exam-passage-body" lang="ja">
                    {current.unit.passage.lead && (
                      <p className="exam-passage-lead">
                        <ExamText text={current.unit.passage.lead} showRuby={showRuby} />
                      </p>
                    )}
                    {current.unit.passage.title && (
                      <h3 className="exam-passage-title">
                        <ExamText text={current.unit.passage.title} showRuby={showRuby} />
                      </h3>
                    )}
                    {current.unit.passage.author && (
                      <p className="exam-passage-author">{current.unit.passage.author}</p>
                    )}

                    {current.unit.passage.image && (
                      <button
                        type="button"
                        className="exam-image-frame"
                        onClick={() => setZoomImage({
                          src: assetSrc(current.unit.passage!.image!),
                          alt: current.unit.passage!.imageAlt ?? "阅读材料图",
                        })}
                      >
                        <img
                          src={assetSrc(current.unit.passage.image)}
                          onError={handleAssetError(current.unit.passage.image)}
                          alt={current.unit.passage.imageAlt ?? "阅读材料图"}
                        />
                      </button>
                    )}

                    {current.unit.passage.paragraphs?.map((para, pIdx) => (
                      <p key={pIdx} className="exam-passage-para">
                        <ExamText
                          text={para}
                          showRuby={showRuby}
                          filledSlots={clozeFilledSlots}
                          activeSlot={current.question.number}
                          onSlotClick={(slotNum) => {
                            const match = current.unit.questions.find((q) => q.number === slotNum);
                            if (match) jumpToQuestion(match.key);
                          }}
                          activeAnchor={activeAnchor}
                          onNoteClick={(id) => {
                            const fn = current.unit.passage?.footnotes?.find((f) => f.id === id) ?? null;
                            setActiveFootnote(fn);
                          }}
                        />
                      </p>
                    ))}

                    {current.unit.passage.subPassages?.map((sub, sIdx) => (
                      <div key={sIdx} className="exam-sub-passage">
                        <h4>{sub.label}</h4>
                        {sub.paragraphs.map((para, pIdx) => (
                          <p key={pIdx} className="exam-passage-para">
                            <ExamText
                              text={para}
                              showRuby={showRuby}
                              filledSlots={clozeFilledSlots}
                              activeSlot={current.question.number}
                              onSlotClick={(slotNum) => {
                                const match = current.unit.questions.find((q) => q.number === slotNum);
                                if (match) jumpToQuestion(match.key);
                              }}
                              activeAnchor={activeAnchor}
                            />
                          </p>
                        ))}
                        {sub.source && <p className="exam-passage-source">{sub.source}</p>}
                      </div>
                    ))}

                    {current.unit.passage.source && (
                      <p className="exam-passage-source">
                        <ExamText text={current.unit.passage.source} showRuby={showRuby} />
                      </p>
                    )}

                    {activeFootnote && (
                      <div className="exam-footnote-pop" role="status">
                        <div>
                          <strong>（注{activeFootnote.id}）{activeFootnote.term}</strong>
                          <p>{activeFootnote.definition}</p>
                        </div>
                        <button type="button" onClick={() => setActiveFootnote(null)} aria-label="关闭注释">
                          <X size={14} />
                        </button>
                      </div>
                    )}

                    {current.unit.passage.footnotes && current.unit.passage.footnotes.length > 0 && (
                      <ul className="exam-footnotes-list">
                        {current.unit.passage.footnotes.map((fn) => (
                          <li key={fn.id}>（注{fn.id}）{fn.term}：{fn.definition}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </aside>
              )}

              {/* Active Question Card */}
              <motion.section
                key={current.question.key}
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className="exam-question-card"
              >
                <div className="exam-q-topline">
                  <div className="exam-q-id">
                    <span className="exam-q-box">{current.question.number}</span>
                    <small>本段第 {currentIdx + 1} / {sectionQuestions.length} 题</small>
                  </div>
                  <div className="exam-q-actions">
                    {!reviewing && (
                      <button
                        type="button"
                        className={`exam-flag-btn${flaggedSet.has(current.question.key) ? " is-flagged" : ""}`}
                        onClick={() => toggleFlag(current.question.key)}
                        aria-pressed={flaggedSet.has(current.question.key)}
                      >
                        <Flag size={14} /> {flaggedSet.has(current.question.key) ? "已标存疑" : "标记存疑"}
                      </button>
                    )}
                  </div>
                </div>

                {current.question.context && (
                  <p className="exam-q-context" lang="ja">
                    <ExamText text={current.question.context} showRuby={showRuby} />
                  </p>
                )}

                {/* Usage-choice target word badge */}
                {current.group.kind === "usage-choice" && current.question.stem && (
                  <div className="exam-usage-target" lang="ja">
                    <span>目标词</span>
                    <strong><ExamText text={current.question.stem} showRuby={showRuby} /></strong>
                  </div>
                )}

                {/* Standard / Blank / Star-ordering / Reading Stem */}
                {current.group.kind !== "usage-choice" && current.question.stem && (
                  <h2 className="exam-q-stem" lang="ja">
                    <ExamText
                      text={current.question.stem}
                      showRuby={current.group.id === "v-m1" ? false : showRuby}
                      filledBlank={selectedAns !== null ? current.question.options[selectedAns] : null}
                      activeAnchor={activeAnchor}
                      onAnchorClick={hasPassage ? focusPassageAnchor : undefined}
                      starSlots={currentStarSlots ? {
                        starIndex: current.question.starIndex ?? 2,
                        placements: currentStarSlots,
                        options: current.question.options,
                        onSlotClick: (slotIdx) => handleStarSlotRemove(current.question, slotIdx),
                        readOnly: !!result,
                      } : undefined}
                    />
                  </h2>
                )}

                {/* Dialogue Stem */}
                {current.question.dialogue && (
                  <div className="exam-dialogue-stem" lang="ja">
                    {current.question.dialogue.map((line, lIdx) => (
                      <div key={lIdx} className="exam-dialogue-row">
                        <span className="exam-dialogue-speaker">
                          <ExamText text={line.speaker} showRuby={showRuby} />
                        </span>
                        <p>
                          <ExamText
                            text={line.text}
                            showRuby={showRuby}
                            filledBlank={selectedAns !== null ? current.question.options[selectedAns] : null}
                            starSlots={currentStarSlots ? {
                              starIndex: current.question.starIndex ?? 2,
                              placements: currentStarSlots,
                              options: current.question.options,
                              onSlotClick: (slotIdx) => handleStarSlotRemove(current.question, slotIdx),
                              readOnly: !!result,
                            } : undefined}
                          />
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Star-ordering helper bar */}
                {current.group.kind === "star-ordering" && currentStarSlots && (
                  <div className="exam-star-helper">
                    <span>
                      <Star size={14} fill="currentColor" /> 点击下方词块按顺序飞入横线槽位，落入 <b>★</b> 的词块会自动涂卡；也可直接按键盘 <kbd>1</kbd>–<kbd>4</kbd> 选定 ★ 答案。
                    </span>
                    {!result && currentStarSlots.some((x) => x !== null) && (
                      <button type="button" className="text-button" onClick={() => resetStarSlots(current.question)}>
                        <RotateCcw size={13} /> 清空重排
                      </button>
                    )}
                  </div>
                )}

                {/* Listening illustration (four-panel / labeled diagram / arrow scene) */}
                {current.question.image && (
                  <div className="exam-q-figure">
                    <button
                      type="button"
                      className="exam-image-frame"
                      onClick={() => setZoomImage({
                        src: assetSrc(current.question.image!),
                        alt: current.question.imageAlt ?? "题目插图",
                      })}
                    >
                      <img
                        src={assetSrc(current.question.image)}
                        onError={handleAssetError(current.question.image)}
                        alt={current.question.imageAlt ?? "题目插图"}
                      />
                      <span className="exam-zoom-chip"><ZoomIn size={13} /> 点击放大</span>
                    </button>
                  </div>
                )}

                {/* Options */}
                <div
                  className={`exam-options${
                    current.question.visualMode === "four-panel-image" ||
                    current.question.visualMode === "arrow-scene" ||
                    current.question.visualMode === "audio-only"
                      ? " is-compact-row"
                      : current.group.kind === "star-ordering"
                        ? " is-star-tiles"
                        : ""
                  }`}
                  role="group"
                  aria-label="回答选项"
                >
                  {current.question.options.map((opt, idx) => {
                    const isPicked = selectedAns === idx;
                    const isCorrect = revealFeedback && idx === current.question.answer;
                    const isWrong = revealFeedback && isPicked && idx !== current.question.answer;
                    const placedSlotIdx = currentStarSlots ? currentStarSlots.indexOf(idx) : -1;
                    const isInStarSlot = currentStarSlots ? placedSlotIdx === (current.question.starIndex ?? 2) : false;

                    return (
                      <motion.button
                        key={idx}
                        type="button"
                        whileHover={!result ? { y: -2 } : undefined}
                        whileTap={!result ? { scale: 0.985 } : undefined}
                        disabled={!!result}
                        onClick={() => {
                          if (current.group.kind === "star-ordering") {
                            handleStarTileClick(current.question, idx);
                          } else {
                            chooseOption(current.question, idx, true);
                          }
                        }}
                        aria-pressed={isPicked}
                        className={`exam-option${isPicked ? " is-selected" : ""}${isCorrect ? " option-correct" : ""}${isWrong ? " option-wrong" : ""}${placedSlotIdx !== -1 ? " is-placed" : ""}${isInStarSlot ? " is-star-picked" : ""}`}
                      >
                        <span className="exam-option-num">{idx + 1}</span>
                        <span className="exam-option-label" lang="ja">
                          {current.question.visualMode === "arrow-scene" || current.question.visualMode === "audio-only"
                            ? `选项 ${opt}`
                            : <ExamText text={opt} showRuby={showRuby} />}
                        </span>
                        <span className="exam-option-end">
                          {isCorrect ? <Check size={18} /> : isWrong ? <X size={18} /> : isInStarSlot ? <Star size={15} fill="currentColor" /> : placedSlotIdx !== -1 ? `槽${placedSlotIdx + 1}` : null}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Review / Instant-check Banner */}
                <AnimatePresence>
                  {revealFeedback && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className={`exam-feedback-box ${
                        selectedAns === current.question.answer
                          ? "is-right"
                          : selectedAns === null
                            ? "is-blank"
                            : "is-wrong"
                      }`}
                    >
                      <div>
                        <strong>
                          {selectedAns === current.question.answer ? (
                            <><Sparkles size={16} /> 答对啦！官方答案：{current.question.answer + 1}</>
                          ) : selectedAns === null ? (
                            <>本题留白 · 官方正确答案：{current.question.answer + 1}</>
                          ) : (
                            <>你选了 {selectedAns + 1} · 官方正确答案：{current.question.answer + 1}</>
                          )}
                        </strong>
                        {current.question.explain && <p>{current.question.explain}</p>}
                        {current.question.translation && (
                          <p className="translation"><span>译</span>{current.question.translation}</p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Prev / Next Navigation */}
                <div className="question-navigation exam-q-nav">
                  <button
                    type="button"
                    className="button secondary"
                    disabled={currentIdx === 0 && !(reviewing && prevReviewSectionIdx !== -1)}
                    onClick={() => moveBy(-1)}
                  >
                    <ChevronLeft size={17} /> {currentIdx === 0 && reviewing && prevReviewSectionIdx !== -1 ? "上一部分" : "上一题"}
                  </button>
                  <span>{currentIdx + 1} / {sectionQuestions.length}</span>
                  {currentIdx < sectionQuestions.length - 1 ? (
                    <button type="button" className="button primary exam-btn-warm" onClick={() => moveBy(1)}>
                      下一题 <ChevronRight size={17} />
                    </button>
                  ) : reviewing && nextReviewSectionIdx !== -1 ? (
                    <button
                      type="button"
                      className="button primary exam-btn-warm"
                      onClick={() => switchToSection(nextReviewSectionIdx, "first")}
                    >
                      下一部分 <ChevronRight size={17} />
                    </button>
                  ) : reviewing ? (
                    <button type="button" className="button primary exam-btn-warm" onClick={() => setReviewing(false)}>
                      回到成绩单 <Trophy size={16} />
                    </button>
                  ) : (
                    <button type="button" className="button primary exam-btn-warm" onClick={() => setConfirmOpen(true)}>
                      {isLastSection ? "完成并交卷" : "完成本段试卷"} <Send size={15} />
                    </button>
                  )}
                </div>

                <div className="quiz-helper exam-kbd-bar">
                  <span>
                    <Check size={14} /> {reviewing ? "复盘模式" : "答题进度与便签自动保存"}
                  </span>
                  <span className="keyboard-hint">
                    <kbd>1</kbd>–<kbd>{current.question.options.length}</kbd> 涂卡{" "}
                    <kbd>←</kbd><kbd>→</kbd> 切题{" "}
                    <kbd>F</kbd> 标存疑
                  </span>
                </div>
              </motion.section>
            </div>
          </div>

          {/* Desktop Right Mark Sheet */}
          <aside className="exam-sheet-aside">
            <ExamMarkSheet
              section={activeSection}
              answers={draft.answers}
              flagged={flaggedSet}
              currentKey={current.question.key}
              reviewing={reviewing}
              onJump={jumpToQuestion}
              onSaveAndExit={() => {
                router.prefetch(`/exams?level=${paper.level}`);
                setExitOpen(true);
              }}
              onFinishSection={() => setConfirmOpen(true)}
              finishLabel={isLastSection ? "完成远征 · 立即交卷" : `交卷并进入下一段`}
              saving={saving}
              exiting={exiting}
            />
          </aside>
        </div>
      )}

      {/* Mobile Mark Sheet Modal */}
      <Modal open={sheetOpen} onOpenChange={setSheetOpen} title="解答用紙 · 涂卡答题卡">
        <ExamMarkSheet
          section={activeSection}
          answers={draft.answers}
          flagged={flaggedSet}
          currentKey={current?.question.key ?? ""}
          reviewing={reviewing}
          onJump={jumpToQuestion}
          onSaveAndExit={() => {
            router.prefetch(`/exams?level=${paper.level}`);
            setSheetOpen(false);
            setExitOpen(true);
          }}
          onFinishSection={() => { setSheetOpen(false); setConfirmOpen(true); }}
          finishLabel={isLastSection ? "完成远征 · 立即交卷" : "交卷并进入下一段"}
          saving={saving}
          exiting={exiting}
        />
      </Modal>

      {/* Section Finish / Final Submit Confirmation */}
      <Modal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={isLastSection ? "准备封卷并查看成绩单？" : `结束「${activeSection.titleZh}」并封袋？`}
        description={isLastSection ? "交卷后将生成成绩单与能力诊断，全卷题目与听解原稿均可逐题复盘。" : "进入下一科目段后，本段将按真实考场规则封袋计分。"}
      >
        <div className="submit-summary">
          <Flag size={30} />
          <strong>
            {isLastSection
              ? `全卷已涂卡 ${totalAnswered} / ${allFlat.length} 题`
              : `本段已涂卡 ${sectionAnswered} / ${sectionFlat.length} 题`}
          </strong>
          <p>
            {(isLastSection ? allFlat.length - totalAnswered : sectionFlat.length - sectionAnswered) > 0
              ? `还有 ${isLastSection ? allFlat.length - totalAnswered : sectionFlat.length - sectionAnswered} 道题留白（存疑 ${draft.flagged.length} 题）。留白题按未答对计分，确定现在封卷吗？`
              : "所有题目都已涂卡完成，准备好揭晓成绩了吗？"}
          </p>
        </div>
        <div className="dialog-actions">
          <button type="button" className="button secondary" onClick={() => setConfirmOpen(false)}>再检查一下</button>
          <button type="button" className="button primary exam-btn-warm" onClick={advanceToNextSectionOrBreak}>
            {isLastSection ? "确认交卷" : "封袋进入中场休息"} <Send size={15} />
          </button>
        </div>
      </Modal>

      {/* Mid-Exam Save & Exit Confirmation */}
      <Modal
        open={exitOpen}
        onOpenChange={setExitOpen}
        title="保存当前进度并暂时离开？"
        description="所有已涂卡答案、存疑标记、メモ便签及当前剩余倒计时都会完整保存在本机，下次在「真题远征」大厅点击「继续上次远征」即可无缝续考。"
      >
        <div className="submit-summary">
          <LogOut size={28} />
          <strong>已答 {totalAnswered} / {allFlat.length} 题</strong>
          <p>当前暂停不会交卷，也不会影响历史成绩。</p>
        </div>
        <div className="dialog-actions">
          <button type="button" className="button secondary" onClick={() => setExitOpen(false)} disabled={exiting}>继续作答</button>
          <button type="button" className="button primary exam-btn-warm" onClick={handleSaveAndExit} disabled={exiting}>
            {exiting ? <><LoaderCircle size={15} className="spin" /> 正在返回大厅…</> : <>保存进度并退出 <LogOut size={15} /></>}
          </button>
        </div>
      </Modal>

      {/* Lightbox Image Zoom Modal */}
      <Modal
        open={!!zoomImage}
        onOpenChange={(open) => { if (!open) setZoomImage(null); }}
        title={zoomImage?.alt ?? "原图预览"}
        className="exam-zoom-modal"
      >
        {zoomImage && <img src={zoomImage.src} alt={zoomImage.alt} className="exam-zoom-img" />}
      </Modal>
    </div>
  );
}
