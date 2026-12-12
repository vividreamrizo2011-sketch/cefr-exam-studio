import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  FastForward,
  Lock,
  Pause,
  Play,
  Rewind,
  Upload,
  Volume2,
  XCircle,
} from "lucide-react";
import {
  LISTENING_AUDIO_FILE,
  LISTENING_AUDIO_PLAYS,
  LISTENING_PARTS,
  LISTENING_SCRIPT,
  LISTENING_TOTAL_QUESTIONS,
} from "../data/listeningPaper";
import { useExamTimer } from "../hooks/useExamTimer";
import { useStrictProctoring } from "../hooks/useStrictProctoring";
import type {
  ExamPhase,
  ExamScoreResult,
  ModuleScore,
} from "../types/exam";
import {
  computeListeningDurationSeconds,
  formatCountdown,
  scoreObjectiveItems,
} from "../utils/examLogic";
import { ExamToolbar, ProctoringWarningModal } from "./ProctoringModals";

interface ListeningModuleProps {
  onScore?: (score: ModuleScore) => void;
}

export function ListeningModule({ onScore }: ListeningModuleProps) {
  const [phase, setPhase] = useState<ExamPhase>("ready");
  const [audioUrl, setAudioUrl] = useState<string>(LISTENING_AUDIO_FILE);
  const [audioSourceLabel, setAudioSourceLabel] = useState<string>(
    "Built-in full listening paper (6 parts)"
  );
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [audioReady, setAudioReady] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isCustomAudio, setIsCustomAudio] = useState<boolean>(false);
  const [playTwice, setPlayTwice] = useState<boolean>(true);
  const [audioStarted, setAudioStarted] = useState<boolean>(false);
  const [audioFinished, setAudioFinished] = useState<boolean>(false);
  const [playCount, setPlayCount] = useState<number>(0);
  const [currentAudioTime, setCurrentAudioTime] = useState<number>(0);
  const [playbackBlocked, setPlaybackBlocked] = useState<boolean>(false);

  const [mcqAnswers, setMcqAnswers] = useState<Record<string, string>>({});
  const [gapAnswers, setGapAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ExamScoreResult | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastAllowedTimeRef = useRef<number>(0);
  const isFinalizingRef = useRef<boolean>(false);
  const customUrlRef = useRef<string | null>(null);

  const allQuestions = useMemo(
    () => LISTENING_PARTS.flatMap((part) => part.questions ?? []),
    []
  );
  const allGaps = useMemo(
    () => LISTENING_PARTS.flatMap((part) => part.gapSegments ?? []),
    []
  );

  const plays = playTwice ? LISTENING_AUDIO_PLAYS : 1;
  const effectiveDuration = audioDuration > 0 ? audioDuration : 0;
  const totalExamSeconds = computeListeningDurationSeconds(
    effectiveDuration || 90,
    plays
  );

  const finalizeExam = useCallback(
    (lockedByProctoring = false) => {
      if (isFinalizingRef.current) return;
      isFinalizingRef.current = true;

      const el = audioRef.current;
      if (el) {
        el.pause();
      }

      const scored = scoreObjectiveItems(
        allQuestions,
        allGaps,
        mcqAnswers,
        gapAnswers
      );
      setResult(scored);
      setPhase(lockedByProctoring ? "locked" : "submitted");
      onScore?.({
        module: "listening",
        scoreOutOf75: scored.scoreOutOf75,
        band: scored.estimatedBand,
        updatedAt: Date.now(),
      });
    },
    [allGaps, allQuestions, gapAnswers, mcqAnswers, onScore]
  );

  const timer = useExamTimer(() => finalizeExam(false));

  const { proctoring, dismissWarning, resetProctoring } = useStrictProctoring({
    isArmed: phase === "active",
    onAutoLockSubmit: () => {
      timer.stop();
      finalizeExam(true);
    },
  });

  useEffect(() => {
    return () => {
      if (customUrlRef.current) {
        URL.revokeObjectURL(customUrlRef.current);
      }
    };
  }, []);

  const handleLoadedMetadata = () => {
    const el = audioRef.current;
    if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;
    setAudioDuration(Math.ceil(el.duration));
  };

  const playAudio = useCallback(async () => {
    const el = audioRef.current;
    if (!el) return false;
    try {
      el.currentTime = 0;
      await el.play();
      setAudioStarted(true);
      setPlaybackBlocked(false);
      return true;
    } catch {
      setAudioStarted(false);
      setPlaybackBlocked(true);
      return false;
    }
  }, []);

  const handleStartExam = () => {
    resetProctoring();
    setResult(null);
    setAudioStarted(false);
    setAudioFinished(false);
    setPlayCount(0);
    setCurrentAudioTime(0);
    setPlaybackBlocked(false);
    setIsCustomAudio(isCustomAudio);
    lastAllowedTimeRef.current = 0;
    isFinalizingRef.current = false;
    setPhase("active");
    timer.start(
      computeListeningDurationSeconds(effectiveDuration || 90, plays)
    );
    // Starting the exam is a user gesture, so browsers permit autoplay here.
    void playAudio();
  };

  const handleStartAudioFallback = () => {
    void playAudio();
  };

  const handleTimeUpdate = () => {
    const el = audioRef.current;
    if (!el) return;
    lastAllowedTimeRef.current = el.currentTime;
    setCurrentAudioTime(el.currentTime);
  };

  const handleAudioEnded = () => {
    const el = audioRef.current;
    if (!el || isFinalizingRef.current) return;

    if (playTwice && playCount < LISTENING_AUDIO_PLAYS - 1) {
      setPlayCount((count) => count + 1);
      el.currentTime = 0;
      void el.play().catch(() => setPlaybackBlocked(true));
      return;
    }
    setAudioFinished(true);
  };

  const handleGuardPause = () => {
    const el = audioRef.current;
    if (
      phase === "active" &&
      audioStarted &&
      !audioFinished &&
      !isFinalizingRef.current &&
      el &&
      !el.ended
    ) {
      void el.play().catch(() => setPlaybackBlocked(true));
    }
  };

  const handleGuardSeeking = () => {
    const el = audioRef.current;
    if (
      phase === "active" &&
      audioStarted &&
      el &&
      Math.abs(el.currentTime - lastAllowedTimeRef.current) > 0.75
    ) {
      el.currentTime = lastAllowedTimeRef.current;
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (customUrlRef.current) {
      URL.revokeObjectURL(customUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    customUrlRef.current = nextUrl;
    setAudioUrl(nextUrl);
    setAudioSourceLabel(`Custom audio: ${file.name}`);
    setIsCustomAudio(true);
    setAudioDuration(0);
    setAudioReady(false);
    setAudioError(null);
  };

  const handleReset = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (customUrlRef.current) {
      URL.revokeObjectURL(customUrlRef.current);
      customUrlRef.current = null;
    }
    resetProctoring();
    setMcqAnswers({});
    setGapAnswers({});
    setResult(null);
    setAudioUrl(LISTENING_AUDIO_FILE);
    setAudioSourceLabel("Built-in full listening paper (6 parts)");
    setAudioDuration(0);
    setAudioReady(false);
    setAudioStarted(false);
    setAudioFinished(false);
    setPlayCount(0);
    setCurrentAudioTime(0);
    setPlaybackBlocked(false);
    setIsCustomAudio(false);
    isFinalizingRef.current = false;
    timer.reset(0);
    setPhase("ready");
  };

  const isEditable = phase === "active";
  const progressPct =
    audioDuration > 0
      ? Math.min(100, Math.round((currentAudioTime / audioDuration) * 100))
      : 0;
  const answeredCount = useMemo(() => {
    const choices = allQuestions.filter(
      (q) => (mcqAnswers[q.id] ?? "").trim().length > 0
    ).length;
    const gaps = allGaps.filter(
      (gap) =>
        gap.type === "gap" &&
        gap.gapId !== undefined &&
        (gapAnswers[gap.gapId] ?? "").trim().length > 0
    ).length;
    return choices + gaps;
  }, [allGaps, allQuestions, gapAnswers, mcqAnswers]);

  return (
    <div className="space-y-6">
      <ProctoringWarningModal
        open={proctoring.warningOpen}
        violations={proctoring.violations}
        onAcknowledge={dismissWarning}
      />

      <ExamToolbar
        moduleTitle="Module 2: CEFR Listening Examination"
        cefrMeta={`6 parts · ${LISTENING_TOTAL_QUESTIONS} questions · recording plays ${plays}× · time depends on audio length`}
        phase={phase}
        secondsRemaining={phase === "ready" ? null : timer.secondsLeft}
        proctoring={proctoring}
        onStart={handleStartExam}
        onSubmit={() => {
          timer.stop();
          finalizeExam(false);
        }}
        onReset={handleReset}
        startLabel={
          audioReady ? "Begin Listening Exam" : "Loading listening audio..."
        }
        submitLabel="Submit Listening Answers"
        disableStart={!audioReady}
      />

      <audio
        ref={audioRef}
        src={audioUrl}
        preload="auto"
        onLoadedMetadata={handleLoadedMetadata}
        onCanPlay={() => setAudioReady(true)}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleAudioEnded}
        onPause={handleGuardPause}
        onSeeking={handleGuardSeeking}
        onError={() =>
          setAudioError(
            "The listening audio could not be loaded. Check that public/audio/cefr-listening-paper.mp3 exists."
          )
        }
        className="hidden"
      />

      {phase === "ready" && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-serif text-lg font-semibold text-slate-900">
                Built-In Listening Paper
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Active track:{" "}
                <strong className="font-semibold text-slate-900">
                  {audioSourceLabel}
                </strong>
                {audioReady && (
                  <>
                    {" "}
                    ({formatCountdown(audioDuration)} per play ·{" "}
                    {formatCountdown(totalExamSeconds)} total with transfer)
                  </>
                )}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                This paper loads automatically with 6 parts and 35 questions:
                short dialogues and monologues, festival note completion,
                speaker matching, map labelling, three longer multiple-choice
                extracts, and a lecture summary. The recording plays twice,
                followed by a 2-minute answer-transfer window. Pause, rewind
                and fast-forward are locked as soon as the exam begins.
              </p>
            </div>

            <div className="flex flex-col items-end gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Use Your Own MP3 (optional)</span>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={playTwice}
                  onChange={(e) => setPlayTwice(e.target.checked)}
                  className="accent-blue-700"
                />
                Play recording twice
              </label>
            </div>
          </div>

          {audioError && (
            <p role="alert" className="mt-3 text-xs font-medium text-red-700">
              {audioError}
            </p>
          )}
          {!audioReady && !audioError && (
            <p className="mt-3 text-xs font-medium text-slate-500">
              Loading the built-in audio file…
            </p>
          )}
        </section>
      )}

      {phase !== "ready" && (
        <section
          aria-label="Single-play exam audio player"
          className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {audioSourceLabel}
                </p>
                <p className="text-xs text-slate-500">
                  {audioFinished
                    ? "Playback complete · Answer transfer active"
                    : audioStarted
                      ? `Playing continuously · Pass ${Math.min(
                          playCount + 1,
                          plays
                        )} of ${plays} · Controls locked`
                      : playbackBlocked
                        ? "Autoplay was blocked. Press Start Audio once."
                        : "Preparing audio…"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleStartAudioFallback}
                disabled={audioStarted || !isEditable}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>{audioStarted ? "Audio Playing" : "Start Audio"}</span>
              </button>

              <button
                type="button"
                disabled
                aria-disabled="true"
                aria-label="Rewind disabled in exam mode"
                title="Rewind disabled during exam"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-400 cursor-not-allowed"
              >
                <Rewind className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Rewind</span>
              </button>

              <button
                type="button"
                disabled
                aria-disabled="true"
                aria-label="Pause disabled in exam mode"
                title="Pause disabled during exam"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-400 cursor-not-allowed"
              >
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pause</span>
              </button>

              <button
                type="button"
                disabled
                aria-disabled="true"
                aria-label="Fast-forward disabled in exam mode"
                title="Fast-forward disabled during exam"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-400 cursor-not-allowed"
              >
                <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Forward</span>
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {formatCountdown(currentAudioTime)}
            </span>
            <div
              aria-label="Locked audio progress bar"
              className="pointer-events-none relative h-2 flex-1 overflow-hidden rounded-full bg-slate-200"
            >
              <div
                className="h-full bg-blue-700 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {formatCountdown(audioDuration)}
            </span>
            {audioStarted && (
              <Lock
                className="h-3.5 w-3.5 text-slate-400"
                aria-label="Seeking locked"
              />
            )}
          </div>

          {isEditable && (
            <p className="mt-3 font-mono text-xs text-slate-500 tabular-nums">
              {answeredCount} / {LISTENING_TOTAL_QUESTIONS} questions answered
            </p>
          )}
        </section>
      )}

      {result && (
        <section
          aria-label="Listening exam results"
          className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Listening Assessment Summary
              </p>
              <h2 className="mt-1 font-serif text-2xl font-semibold text-slate-900">
                CEFR Band: {result.estimatedBand}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-6 font-mono text-sm tabular-nums">
              <div>
                <span className="text-slate-500">Raw score: </span>
                <strong className="font-semibold text-slate-900">
                  {result.correctCount} / {result.totalCount}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Skill score: </span>
                <strong className="font-semibold text-blue-700">
                  {result.scoreOutOf75} / 75
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Accuracy: </span>
                <strong className="font-semibold text-slate-900">
                  {result.percentage}%
                </strong>
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Official bands: 38–50 = B1 · 51–64 = B2 · 65–75 = C1. Below 38 does
            not confirm B1.
          </p>
        </section>
      )}

      {phase !== "ready" && (
        <div className="space-y-6">
          {LISTENING_PARTS.map((part) => (
            <section
              key={part.id}
              className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-6"
            >
              <div className="border-b border-slate-100 pb-4">
                <p className="text-xs font-medium text-slate-500">
                  Part {part.partNumber} · CEFR {part.cefrRange}
                </p>
                <h2 className="mt-1 font-serif text-xl font-semibold text-slate-900">
                  {part.title}
                </h2>
                <p className="mt-1 text-sm text-slate-600">{part.instructions}</p>
              </div>

              {part.matchingOptions && (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {part.matchingLabel ?? "Statements"}
                  </p>
                  <ul className="mt-2 space-y-2 text-sm leading-relaxed text-slate-700">
                    {part.matchingOptions.map((option) => (
                      <li key={option.key} className="flex gap-2.5">
                        <span className="font-mono text-xs font-semibold text-slate-500">
                          {option.key}
                        </span>
                        <span>{option.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {part.visualSrc && (
                <figure className="mt-5 overflow-hidden rounded-xl border border-slate-300 bg-slate-50">
                  <img
                    src={part.visualSrc}
                    alt={part.visualAlt ?? "Listening plan"}
                    className="block w-full"
                  />
                  {part.visualCaption && (
                    <figcaption className="border-t border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-500">
                      {part.visualCaption}
                    </figcaption>
                  )}
                </figure>
              )}

              {part.questions && (
                <div className="mt-5 space-y-5">
                  {part.questions.map((q) => {
                    const itemFeedback = result?.itemResults[q.id];
                    const options = q.options ?? part.matchingOptions ?? [];
                    const compactMatching =
                      !q.options && !!part.matchingOptions;
                    return (
                      <fieldset
                        key={q.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                      >
                        <legend className="px-1 text-sm font-semibold text-slate-900">
                          Question {q.number}
                        </legend>
                        <p className="mt-1 text-sm text-slate-800">{q.prompt}</p>
                        {compactMatching ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {options.map((opt) => {
                              const selected = mcqAnswers[q.id] === opt.key;
                              return (
                                <label
                                  key={opt.key}
                                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${
                                    selected
                                      ? "border-blue-600 bg-blue-700 text-white"
                                      : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                                  } ${!isEditable ? "cursor-default opacity-90" : ""}`}
                                >
                                  <input
                                    type="radio"
                                    name={q.id}
                                    value={opt.key}
                                    checked={selected}
                                    disabled={!isEditable}
                                    onChange={() =>
                                      setMcqAnswers((prev) => ({
                                        ...prev,
                                        [q.id]: opt.key,
                                      }))
                                    }
                                    className="sr-only"
                                  />
                                  <span>{opt.key}</span>
                                </label>
                              );
                            })}
                          </div>
                        ) : (
                          <div
                            className={`mt-3 grid gap-2 ${
                              options.length === 3
                                ? "sm:grid-cols-3"
                                : "sm:grid-cols-2"
                            }`}
                          >
                            {options.map((opt) => {
                              const selected = mcqAnswers[q.id] === opt.key;
                              return (
                                <label
                                  key={opt.key}
                                  className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors ${
                                    selected
                                      ? "border-blue-600 bg-blue-50/70 text-slate-900"
                                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                                  } ${!isEditable ? "cursor-default opacity-90" : ""}`}
                                >
                                  <input
                                    type="radio"
                                    name={q.id}
                                    value={opt.key}
                                    checked={selected}
                                    disabled={!isEditable}
                                    onChange={() =>
                                      setMcqAnswers((prev) => ({
                                        ...prev,
                                        [q.id]: opt.key,
                                      }))
                                    }
                                    className="mt-0.5 accent-blue-700"
                                  />
                                  <span>
                                    <strong className="font-mono text-xs font-semibold text-slate-500">
                                      {opt.key}.
                                    </strong>{" "}
                                    {opt.text}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                        {itemFeedback && (
                          <div className="mt-3 flex items-start gap-2 border-t border-slate-200 pt-2.5 text-xs">
                            {itemFeedback.isCorrect ? (
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            ) : (
                              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                            )}
                            <span className="text-slate-700">
                              <strong className="font-semibold">
                                {itemFeedback.isCorrect
                                  ? "Correct"
                                  : `Incorrect (Key: ${itemFeedback.correctAnswer})`}
                              </strong>{" "}
                              — {q.explanation}
                            </span>
                          </div>
                        )}
                      </fieldset>
                    );
                  })}
                </div>
              )}

              {part.gapSegments && (
                <div className="mt-5 whitespace-pre-line rounded-lg border border-slate-200 bg-slate-50 p-5 text-[15px] leading-loose text-slate-800">
                  {part.gapSegments.map((seg, idx) => {
                    if (seg.type === "text") {
                      return <Fragment key={idx}>{seg.content}</Fragment>;
                    }
                    const gapId = seg.gapId!;
                    const itemFeedback = result?.itemResults[gapId];
                    return (
                      <span
                        key={gapId}
                        className="mx-1 inline-flex items-center gap-1 align-baseline"
                      >
                        <label
                          htmlFor={gapId}
                          className="font-mono text-xs font-semibold text-slate-500 tabular-nums"
                        >
                          ({seg.number})
                        </label>
                        <input
                          id={gapId}
                          type="text"
                          disabled={!isEditable}
                          value={gapAnswers[gapId] ?? ""}
                          onChange={(e) =>
                            setGapAnswers((prev) => ({
                              ...prev,
                              [gapId]: e.target.value,
                            }))
                          }
                          placeholder={seg.hint ?? "answer"}
                          aria-label={`Listening gap ${seg.number}`}
                          className={`w-32 rounded border bg-white px-2 py-0.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-100 ${
                            itemFeedback
                              ? itemFeedback.isCorrect
                                ? "border-emerald-500 text-emerald-900"
                                : "border-red-400 text-red-900"
                              : "border-slate-300"
                          }`}
                        />
                        {itemFeedback && !itemFeedback.isCorrect && (
                          <span className="font-mono text-xs font-medium text-emerald-700">
                            [{itemFeedback.correctAnswer}]
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              )}
            </section>
          ))}

          {result && (
            <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-6">
              <h3 className="font-serif text-lg font-semibold text-slate-900">
                Listening Transcript
              </h3>
              <div className="mt-3 space-y-2.5 text-sm text-slate-700">
                {LISTENING_SCRIPT.map((cue, idx) => (
                  <p key={idx}>
                    <strong className="font-semibold text-slate-900">
                      {cue.speaker}:
                    </strong>{" "}
                    {cue.text}
                  </p>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
