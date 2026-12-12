import {
  BookOpen,
  Headphones,
  Mic,
  PenTool,
  RotateCcw,
  Trophy,
} from "lucide-react";
import type { ModuleScore } from "../types/exam";
import { averageSkillScores } from "../utils/examLogic";

interface ResultsDashboardProps {
  scores: ModuleScore[];
  collectionNumber?: number;
  collectionTitle?: string;
  totalCollections?: number;
  onReset?: () => void;
}

const SKILLS: {
  module: ModuleScore["module"];
  label: string;
  icon: typeof BookOpen;
  detail: string;
  tone: string;
}[] = [
  {
    module: "reading",
    label: "Reading",
    icon: BookOpen,
    detail: "5 parts · 35 questions",
    tone: "text-indigo-600",
  },
  {
    module: "listening",
    label: "Listening",
    icon: Headphones,
    detail: "6 parts · 35 questions",
    tone: "text-teal-600",
  },
  {
    module: "writing",
    label: "Writing",
    icon: PenTool,
    detail: "3 tasks · AI examiner",
    tone: "text-amber-600",
  },
  {
    module: "speaking",
    label: "Speaking",
    icon: Mic,
    detail: "4 parts · AI examiner",
    tone: "text-rose-600",
  },
];

function bandTone(band: string): string {
  if (band === "C1") return "text-emerald-700";
  if (band === "B2") return "text-blue-700";
  if (band === "B1") return "text-amber-700";
  return "text-rose-700";
}

export function ResultsDashboard({
  scores,
  collectionNumber,
  collectionTitle,
  totalCollections = 100,
  onReset,
}: ResultsDashboardProps) {
  const byModule = new Map(scores.map((score) => [score.module, score]));
  const summary = averageSkillScores(scores);
  const isComplete = summary.completed === 4;
  const isPassed = isComplete && summary.average >= 38;
  const hasNextCollection =
    collectionNumber !== undefined && collectionNumber < totalCollections;

  return (
    <section
      aria-label="Overall four-skill results"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_2px_18px_rgba(15,23,42,0.06)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <p className="text-xs font-semibold tracking-wide text-blue-700">
            {collectionNumber
              ? `Collection ${String(collectionNumber).padStart(3, "0")}${collectionTitle ? ` · ${collectionTitle}` : ""}`
              : "Overall Results Dashboard"}
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-slate-900">
            Four-Skill CEFR Profile
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Each skill is scored out of 75. The overall result is the average of
            all four skills in this collection.
          </p>
        </div>

        <div className="text-right">
          <div className="flex items-center justify-end gap-2">
            <Trophy className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {summary.completed > 0 ? summary.average : "—"}
              <span className="text-sm font-normal text-slate-500"> / 75</span>
            </span>
          </div>
          <p
            className={`mt-1 text-sm font-semibold ${bandTone(summary.band)}`}
          >
            {summary.completed > 0 ? summary.band : "Not started"}
            {summary.completed > 0 && !isComplete && (
              <span className="ml-1 font-normal text-slate-500">
                (provisional · {summary.completed}/4 skills)
              </span>
            )}
          </p>
          {isComplete && hasNextCollection && (
            <p
              className={`mt-1 text-xs font-medium ${
                isPassed ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              {isPassed
                ? `Passed — Collection ${String(
                    (collectionNumber ?? 0) + 1
                  ).padStart(3, "0")} is unlocked.`
                : "Complete below B1 — reach a 38/75 average to unlock the next collection."}
            </p>
          )}
          {isPassed && !hasNextCollection && (
            <p className="mt-1 text-xs font-medium text-emerald-700">
              Passed — you have completed the final collection.
            </p>
          )}
          {onReset && summary.completed > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              {collectionNumber
                ? `Reset Collection ${String(collectionNumber).padStart(3, "0")} scores`
                : "Reset saved scores"}
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SKILLS.map((skill) => {
          const score = byModule.get(skill.module);
          const Icon = skill.icon;
          return (
            <div
              key={skill.module}
              className={`rounded-lg border px-4 py-3.5 ${
                score
                  ? "border-blue-100 bg-gradient-to-br from-blue-50 to-white shadow-sm"
                  : "border-dashed border-slate-200 bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Icon className={`h-3.5 w-3.5 ${skill.tone}`} aria-hidden="true" />
                  {skill.label}
                </span>
                {score ? (
                  <span
                    className={`text-xs font-semibold ${bandTone(score.band)}`}
                  >
                    {score.band}
                  </span>
                ) : (
                  <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                    Not taken
                  </span>
                )}
              </div>
              <p className="mt-2 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {score ? score.scoreOutOf75 : "—"}
                <span className="text-xs font-normal text-slate-400"> / 75</span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">{skill.detail}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
        <p>
          Official bands: <strong className="font-semibold">38–50 B1</strong> ·{" "}
          <strong className="font-semibold">51–64 B2</strong> ·{" "}
          <strong className="font-semibold">65–75 C1</strong>. Below 38 does not
          confirm B1.
        </p>
        <p className="font-mono tabular-nums">
          {summary.completed}/4 skill scores saved for this collection
        </p>
      </div>
    </section>
  );
}
