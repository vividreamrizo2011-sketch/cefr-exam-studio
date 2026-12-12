import { useCallback, useState } from "react";
import { AlertCircle, CheckCircle2, FileText } from "lucide-react";
import { useStrictProctoring } from "../hooks/useStrictProctoring";
import type {
  ExamPhase,
  ModuleScore,
  WritingGradeResponse,
  WritingTaskSpec,
} from "../types/exam";
import {
  countWords,
  getCefrBandFromScore,
  getWordTargetStatus,
} from "../utils/examLogic";
import { gradeWritingFree } from "../utils/freeAi";
import { ExamToolbar, ProctoringWarningModal } from "./ProctoringModals";

interface WritingModuleProps {
  tasks: WritingTaskSpec[];
  collectionId?: string;
  collectionTitle?: string;
  onScore?: (score: ModuleScore) => void;
}

function emptyResponses(tasks: WritingTaskSpec[]): Record<string, string> {
  return Object.fromEntries(tasks.map((task) => [task.id, ""]));
}

export function WritingModule({
  tasks,
  collectionId,
  collectionTitle,
  onScore,
}: WritingModuleProps) {
  const [phase, setPhase] = useState<ExamPhase>("ready");
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [responses, setResponses] = useState<Record<string, string>>(() =>
    emptyResponses(tasks)
  );
  const [isGrading, setIsGrading] = useState<boolean>(false);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [gradeNotice, setGradeNotice] = useState<string | null>(null);
  const [gradeResult, setGradeResult] = useState<WritingGradeResponse | null>(
    null
  );

  const submitForAiGrading = useCallback(
    async (lockedByProctoring = false) => {
      setGradeError(null);
      setGradeNotice(null);
      const hasAnyText = Object.values(responses).some(
        (text) => text.trim().length > 0
      );

      if (lockedByProctoring && !hasAnyText) {
        setPhase("locked");
        return;
      }

      if (!hasAnyText) {
        setGradeError(
          "Write a response in at least one writing page before submitting for AI grading."
        );
        return;
      }

      setIsGrading(true);
      try {
        const result = await gradeWritingFree(responses, tasks);
        const graded = result.grade;
        setGradeResult(graded);
        setGradeNotice(result.notice ?? null);
        setPhase(lockedByProctoring ? "locked" : "submitted");
        onScore?.({
          module: "writing",
          scoreOutOf75: Math.max(0, Math.min(75, Math.round(graded.overallScore))),
          band:
            graded.overallBand ||
            getCefrBandFromScore(Math.round(graded.overallScore)),
          updatedAt: Date.now(),
          collectionId,
        });
      } catch (err) {
        setGradeError(
          err instanceof Error ? err.message : "Failed to grade writing tasks."
        );
        if (lockedByProctoring) {
          setPhase("locked");
        }
      } finally {
        setIsGrading(false);
      }
    },
    [collectionId, onScore, responses, tasks]
  );

  const { proctoring, dismissWarning, resetProctoring } = useStrictProctoring({
    isArmed: phase === "active",
    onAutoLockSubmit: () => {
      setPhase("locked");
      void submitForAiGrading(true);
    },
  });

  const handleStart = () => {
    resetProctoring();
    setGradeError(null);
    setGradeNotice(null);
    setGradeResult(null);
    setPhase("active");
  };

  const handleReset = () => {
    resetProctoring();
    setResponses(emptyResponses(tasks));
    setGradeError(null);
    setGradeNotice(null);
    setGradeResult(null);
    setActivePageIndex(0);
    setPhase("ready");
  };

  const currentTask = tasks[activePageIndex] ?? tasks[0];
  const currentText = responses[currentTask.id] ?? "";
  const wordCount = countWords(currentText);
  const wordStatus = getWordTargetStatus(
    wordCount,
    currentTask.targetWordsMin,
    currentTask.targetWordsMax
  );
  const isEditable = phase === "active" && !isGrading;

  return (
    <div className="space-y-6">
      <ProctoringWarningModal
        open={proctoring.warningOpen}
        violations={proctoring.violations}
        onAcknowledge={dismissWarning}
      />

      <ExamToolbar
        moduleTitle={`Module 3: CEFR Writing Paper${collectionTitle ? ` — ${collectionTitle}` : ""}`}
        cefrMeta={`${tasks.length} tasks · Task 1 same theme (~20 min) · Task 2 essay (~40 min) · AI band score out of 75`}
        phase={phase}
        secondsRemaining={null}
        proctoring={proctoring}
        onStart={handleStart}
        onSubmit={() => void submitForAiGrading(false)}
        onReset={handleReset}
        startLabel="Begin Writing Exam"
        submitLabel={isGrading ? "Grading with AI..." : "Submit for AI Grading"}
        disableSubmit={isGrading}
      />

      {phase === "ready" && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-6">
          <h2 className="font-serif text-lg font-semibold text-slate-900">
            Writing Booklet Structure
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Complete all {tasks.length} writing pages in about one hour.
            Task 1 uses one shared event announcement for this collection:
            write an informal email to a friend (~50 words) and a formal
            email to the organiser (120–150 words). Task 2 is a discussion
            essay (180–200+ words). Each page pins your prompt at the top
            above a 42-line ruled exam sheet. Click{" "}
            <strong className="font-semibold text-slate-900">
              Begin Writing Exam
            </strong>{" "}
            to unlock the booklet and arm proctoring.
          </p>
        </section>
      )}

      {gradeError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{gradeError}</span>
        </div>
      )}

      {gradeNotice && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {gradeNotice}
        </div>
      )}

      {gradeResult && (
        <section
          aria-label="Free AI CEFR writing evaluation"
          className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-medium text-blue-700">
                Examiner Evaluation Report
              </p>
              <h2 className="mt-1 font-serif text-2xl font-semibold text-slate-900">
                Overall CEFR Band:{" "}
                {gradeResult.overallBand ||
                  getCefrBandFromScore(gradeResult.overallScore)}
              </h2>
            </div>
            <div className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {gradeResult.overallScore} / 75
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-700">
            {gradeResult.summary}
          </p>

          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { label: "Task Achievement", val: gradeResult.criteria.taskAchievement },
              { label: "Coherence", val: gradeResult.criteria.coherence },
              { label: "Vocabulary", val: gradeResult.criteria.vocabulary },
              { label: "Grammar", val: gradeResult.criteria.grammar },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
              >
                <p className="text-xs text-slate-500">{item.label}</p>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                  {item.val} / 10
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-4">
            {gradeResult.tasks.map((t) => (
              <div
                key={t.taskId}
                className="rounded-lg border border-slate-200 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-base font-semibold text-slate-900">
                    {t.taskId}
                  </h3>
                  <span className="font-mono text-xs font-semibold text-blue-700">
                    Band {t.band}
                  </span>
                </div>
                <p className="text-sm text-slate-700">
                  <strong className="font-semibold text-emerald-700">
                    Strengths:
                  </strong>{" "}
                  {t.strengths}
                </p>
                <p className="text-sm text-slate-700">
                  <strong className="font-semibold text-amber-700">
                    Next steps:
                  </strong>{" "}
                  {t.improvements}
                </p>
                <p className="text-xs text-slate-600 bg-slate-50 rounded p-2.5">
                  <strong className="font-semibold text-slate-800">
                    Suggested upgrade:
                  </strong>{" "}
                  {t.correctedSample}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {phase !== "ready" && (
        <div className="space-y-4">
          {/* 3-Page Navigation Switcher */}
          <div
            role="tablist"
            aria-label="Writing task pages"
            className="flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-2"
          >
            {tasks.map((task, idx) => {
              const count = countWords(responses[task.id] ?? "");
              const isSelected = activePageIndex === idx;
              return (
                <button
                  key={task.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActivePageIndex(idx)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {task.pageLabel} · {task.title}
                  </span>
                  <span className="font-mono opacity-80 tabular-nums">
                    ({count}w)
                  </span>
                </button>
              );
            })}
          </div>

          {/* Pinned Task Prompt Header */}
          <section
            aria-label="Pinned writing task prompt"
            className="md:sticky md:top-3 md:z-20 rounded-xl border border-slate-300 bg-white p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {currentTask.pageLabel} · CEFR {currentTask.cefrLevel} · Target{" "}
                  {currentTask.targetLabel}
                  {currentTask.recommendedMinutes && (
                    <>
                      {" "}
                      · Recommended {currentTask.recommendedMinutes} min
                    </>
                  )}
                </p>
                <h2 className="mt-0.5 font-serif text-lg font-semibold text-slate-900">
                  {currentTask.promptSubject}
                </h2>
                <p className="text-xs text-slate-500">
                  {currentTask.senderOrContext}
                </p>
              </div>

              <div className="text-right font-mono text-xs tabular-nums">
                <p className="font-semibold text-slate-900">
                  {wordCount} words{" "}
                  <span className="text-slate-400">
                    / {currentTask.targetLabel}
                  </span>
                </p>
                <p
                  className={`mt-0.5 inline-flex items-center gap-1 font-sans font-medium ${
                    wordStatus === "on_target"
                      ? "text-emerald-700"
                      : wordStatus === "over"
                        ? "text-amber-700"
                        : "text-slate-500"
                  }`}
                >
                  {wordStatus === "on_target" && (
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>
                    {wordStatus === "empty" && "Start writing below"}
                    {wordStatus === "under" &&
                      `${currentTask.targetWordsMin - wordCount} words below target`}
                    {wordStatus === "on_target" && "Within target word count"}
                    {wordStatus === "over" && "Above suggested target"}
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-3 space-y-2 text-sm leading-relaxed text-slate-700">
              {currentTask.promptBody.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>

            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
              {currentTask.requirements.map((req, idx) => (
                <li key={idx}>• {req}</li>
              ))}
            </ul>
          </section>

          {/* 42-Line Lined Exam Paper Sheet */}
          <section
            aria-label={`Lined answer sheet for ${currentTask.title}`}
            className="overflow-hidden rounded-xl border border-slate-300 bg-white"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-2.5 text-xs text-slate-600">
              <span>Candidate Answer Sheet · 42 Ruled Lines</span>
              <span className="font-mono tabular-nums">
                Live Word Count: {wordCount}
              </span>
            </div>

            <label htmlFor={`sheet-${currentTask.id}`} className="sr-only">
              {currentTask.title} lined exam writing area
            </label>
            <textarea
              id={`sheet-${currentTask.id}`}
              rows={42}
              disabled={!isEditable}
              value={currentText}
              onChange={(e) =>
                setResponses((prev) => ({
                  ...prev,
                  [currentTask.id]: e.target.value,
                }))
              }
              placeholder={`Write your ${currentTask.title.toLowerCase()} response here (${currentTask.targetLabel})...`}
              className="exam-lined-paper block w-full border-0 text-[15px] text-slate-900 placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-80"
            />
          </section>
        </div>
      )}
    </div>
  );
}
