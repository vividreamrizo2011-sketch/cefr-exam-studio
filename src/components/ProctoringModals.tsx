import { AlertTriangle, Lock, ShieldCheck, Timer } from "lucide-react";
import type { ExamPhase, ProctoringState } from "../types/exam";
import { formatCountdown } from "../utils/examLogic";

interface ProctoringWarningModalProps {
  open: boolean;
  violations: number;
  onAcknowledge: () => void;
}

export function ProctoringWarningModal({
  open,
  violations,
  onAcknowledge,
}: ProctoringWarningModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="strict-warning-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-xl border border-amber-300 bg-white p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wide text-amber-700">
              Strict Exam Warning · Violation {violations} of 2
            </p>
            <h2
              id="strict-warning-title"
              className="mt-1 font-serif text-xl font-semibold text-slate-900"
            >
              Tab or Window Switch Detected
            </h2>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          Anti-cheating strict mode is active. Leaving this exam tab or window
          is prohibited. This is your{" "}
          <strong className="font-semibold text-slate-900">
            first and final warning
          </strong>
          . A second violation will immediately lock and submit your exam.
        </p>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onAcknowledge}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 whitespace-nowrap shrink-0"
          >
            Return to Exam
          </button>
        </div>
      </div>
    </div>
  );
}

interface ExamToolbarProps {
  moduleTitle: string;
  cefrMeta: string;
  phase: ExamPhase;
  secondsRemaining: number | null;
  proctoring: ProctoringState;
  onStart?: () => void;
  onSubmit?: () => void;
  onReset?: () => void;
  startLabel?: string;
  submitLabel?: string;
  disableStart?: boolean;
  disableSubmit?: boolean;
}

export function ExamToolbar({
  moduleTitle,
  cefrMeta,
  phase,
  secondsRemaining,
  proctoring,
  onStart,
  onSubmit,
  onReset,
  startLabel = "Start Proctored Exam",
  submitLabel = "Submit Exam",
  disableStart = false,
  disableSubmit = false,
}: ExamToolbarProps) {
  const isLowTime = secondsRemaining !== null && secondsRemaining <= 120;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-[0_2px_18px_rgba(15,23,42,0.06)]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-xl font-semibold text-slate-900">
            {moduleTitle}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{cefrMeta}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              {phase === "locked" ? (
                <>
                  <Lock className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                  <span className="text-red-700">Exam Auto-Locked (2 Violations)</span>
                </>
              ) : (
                <>
                  <ShieldCheck
                    className={`h-3.5 w-3.5 ${
                      proctoring.violations > 0 ? "text-amber-600" : "text-emerald-600"
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    Strict Mode {phase === "active" ? "Armed" : "Standby"} ({proctoring.violations}/2 warnings)
                  </span>
                </>
              )}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {secondsRemaining !== null && (
            <div
              aria-label="Exam countdown timer"
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-sm font-semibold tabular-nums ${
                isLowTime && phase === "active"
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-slate-200 bg-slate-50 text-slate-900"
              }`}
            >
              <Timer className="h-4 w-4" aria-hidden="true" />
              <span>{formatCountdown(secondsRemaining)}</span>
            </div>
          )}

          {phase === "ready" && onStart && (
            <button
              type="button"
              disabled={disableStart}
              onClick={onStart}
              className="rounded-lg bg-gradient-to-r from-blue-700 to-indigo-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:from-blue-800 hover:to-indigo-800 disabled:cursor-not-allowed disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-500 disabled:shadow-none whitespace-nowrap shrink-0"
            >
              {startLabel}
            </button>
          )}

          {phase === "active" && onSubmit && (
            <button
              type="button"
              disabled={disableSubmit}
              onClick={onSubmit}
              className="rounded-lg bg-gradient-to-r from-blue-700 to-indigo-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:from-blue-800 hover:to-indigo-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {submitLabel}
            </button>
          )}

          {(phase === "submitted" || phase === "locked") && onReset && (
            <button
              type="button"
              onClick={onReset}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Retake Module
            </button>
          )}
        </div>
      </div>

      {proctoring.lockedReason && (
        <div
          role="alert"
          className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          <Lock className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{proctoring.lockedReason}</span>
        </div>
      )}
    </div>
  );
}
