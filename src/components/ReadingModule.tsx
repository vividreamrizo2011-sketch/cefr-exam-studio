import { Fragment, useCallback, useMemo, useRef, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { useExamTimer } from "../hooks/useExamTimer";
import { useStrictProctoring } from "../hooks/useStrictProctoring";
import type {
  ExamPhase,
  ExamScoreResult,
  ModuleScore,
  ReadingPart,
} from "../types/exam";
import { READING_EXAM_SECONDS, scoreObjectiveItems } from "../utils/examLogic";
import { ExamToolbar, ProctoringWarningModal } from "./ProctoringModals";

interface ReadingModuleProps {
  parts: ReadingPart[];
  totalQuestions: number;
  collectionId?: string;
  collectionTitle?: string;
  onScore?: (score: ModuleScore) => void;
}

export function ReadingModule({
  parts,
  totalQuestions,
  collectionId,
  collectionTitle,
  onScore,
}: ReadingModuleProps) {
  const [phase, setPhase] = useState<ExamPhase>("ready");
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, string>>({});
  const [gapAnswers, setGapAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ExamScoreResult | null>(null);
  const finalizedRef = useRef(false);

  const allQuestions = useMemo(
    () => parts.flatMap((part) => part.questions ?? []),
    [parts]
  );
  const allGaps = useMemo(
    () => parts.flatMap((part) => part.gapSegments ?? []),
    [parts]
  );

  const finalizeExam = useCallback(
    (lockedByProctoring = false) => {
      if (finalizedRef.current) return;
      finalizedRef.current = true;

      const scored = scoreObjectiveItems(
        allQuestions,
        allGaps,
        mcqAnswers,
        gapAnswers
      );
      setResult(scored);
      setPhase(lockedByProctoring ? "locked" : "submitted");
      onScore?.({
        module: "reading",
        scoreOutOf75: scored.scoreOutOf75,
        band: scored.estimatedBand,
        updatedAt: Date.now(),
        collectionId,
      });
    },
    [allGaps, allQuestions, collectionId, gapAnswers, mcqAnswers, onScore]
  );

  const timer = useExamTimer(() => finalizeExam(false));

  const { proctoring, dismissWarning, resetProctoring } = useStrictProctoring({
    isArmed: phase === "active",
    onAutoLockSubmit: () => {
      timer.stop();
      finalizeExam(true);
    },
  });

  const handleStart = () => {
    resetProctoring();
    finalizedRef.current = false;
    setResult(null);
    setPhase("active");
    timer.start(READING_EXAM_SECONDS);
  };

  const handleSubmit = () => {
    timer.stop();
    finalizeExam(false);
  };

  const handleReset = () => {
    resetProctoring();
    setMcqAnswers({});
    setGapAnswers({});
    setResult(null);
    finalizedRef.current = false;
    timer.reset(READING_EXAM_SECONDS);
    setPhase("ready");
  };

  const isEditable = phase === "active";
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
        moduleTitle={`Module 1: CEFR Reading Comprehension${collectionTitle ? ` — ${collectionTitle}` : ""}`}
        cefrMeta={`${parts.length} parts · ${totalQuestions} questions · 60-minute limit · Scored out of 75`}
        phase={phase}
        secondsRemaining={phase === "ready" ? null : timer.secondsLeft}
        proctoring={proctoring}
        onStart={handleStart}
        onSubmit={handleSubmit}
        onReset={handleReset}
        startLabel="Begin Reading Exam"
        submitLabel="Submit Reading Answers"
      />

      {phase === "ready" && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-6">
          <h2 className="font-serif text-lg font-semibold text-slate-900">
            Candidate Instructions
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            This paper contains{" "}
            <strong>
              {parts.length} parts and {totalQuestions} questions
            </strong>
            : a passage gap-fill, statement-to-notice matching,
            paragraph-heading matching, a longer text with multiple choice
            and True/False/Not Given, and a summary completion. Once you click{" "}
            <strong className="font-semibold text-slate-900">
              Begin Reading Exam
            </strong>
            , the 60:00 countdown and strict anti-cheating proctoring become
            active. Your raw score is converted to the official 75-point scale.
          </p>
        </section>
      )}

      {result && (
        <section
          aria-label="Reading exam results"
          className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Reading Assessment Summary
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
          {isEditable && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
              <span className="font-medium">Reading paper in progress</span>
              <span className="font-mono text-xs tabular-nums">
                {answeredCount} / {totalQuestions} answered
              </span>
            </div>
          )}

          {parts.map((part) => (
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

              {part.passageTitle && (
                <h3 className="mt-5 font-serif text-lg font-semibold text-slate-900">
                  {part.passageTitle}
                </h3>
              )}

              {part.passageParagraphs && (
                <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-slate-700">
                  {part.passageParagraphs.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>
              )}

              {part.matchingOptions && (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {part.matchingLabel ?? "Notices"}
                  </p>
                  <ul className="mt-2 space-y-2.5 text-sm leading-relaxed text-slate-700">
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

              {part.wordBank && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                    Word bank
                  </p>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm font-medium text-amber-900">
                    {part.wordBank.map((word) => (
                      <span key={word}>{word}</span>
                    ))}
                  </p>
                </div>
              )}

              {part.gapSegments && (
                <div className="mt-4 whitespace-pre-line rounded-lg border border-slate-200 bg-slate-50 p-5 text-[15px] leading-loose text-slate-800">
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
                          placeholder="word"
                          aria-label={`Gap ${seg.number}`}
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

              {part.questions && (
                <div className="mt-5 space-y-5">
                  {part.questions.map((q) => {
                    const itemFeedback = result?.itemResults[q.id];
                    const options = q.options ?? part.matchingOptions ?? [];
                    const compactMatching = !q.options && !!part.matchingOptions;
                    return (
                      <fieldset
                        key={q.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                      >
                        <legend className="px-1 text-sm font-semibold text-slate-900">
                          Question {q.number}
                        </legend>
                        <p className="mt-1 text-sm leading-relaxed text-slate-800">
                          {q.prompt}
                        </p>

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
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                                aria-hidden="true"
                              />
                            ) : (
                              <XCircle
                                className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                                aria-hidden="true"
                              />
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
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
