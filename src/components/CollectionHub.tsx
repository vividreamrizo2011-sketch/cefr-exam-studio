import { useMemo, useState } from "react";
import { CheckCircle2, Lock, Play, Search, Trophy } from "lucide-react";
import type { CollectionScoreMap } from "../types/exam";
import { getCefrBandFromScore } from "../utils/examLogic";
import {
  getCollectionAverage,
  getCompletedSkillCount,
  isCollectionPassed,
  isCollectionUnlocked,
} from "../utils/progression";

export interface CollectionSummaryItem {
  id: string;
  number: number;
  title: string;
  theme: string;
  cefrRange: string;
  description: string;
}

interface CollectionHubProps {
  summaries: CollectionSummaryItem[];
  scoreBuckets: CollectionScoreMap;
  activeCollectionId: string;
  onSelectCollection: (collectionId: string) => void;
}

type Filter = "all" | "unlocked" | "passed" | "locked";

export function CollectionHub({
  summaries,
  scoreBuckets,
  activeCollectionId,
  onSelectCollection,
}: CollectionHubProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const stats = useMemo(() => {
    let passed = 0;
    let unlocked = 0;
    let inProgress = 0;
    for (const summary of summaries) {
      const bucket = scoreBuckets[summary.id];
      if (isCollectionPassed(bucket)) passed += 1;
      if (isCollectionUnlocked(summary.number, scoreBuckets)) unlocked += 1;
      const completed = getCompletedSkillCount(bucket);
      if (completed > 0 && completed < 4) inProgress += 1;
    }
    return { passed, unlocked, inProgress };
  }, [scoreBuckets, summaries]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return summaries.filter((summary) => {
      const bucket = scoreBuckets[summary.id];
      const unlocked = isCollectionUnlocked(summary.number, scoreBuckets);
      if (filter === "unlocked" && !unlocked) return false;
      if (filter === "passed" && !isCollectionPassed(bucket)) return false;
      if (filter === "locked" && unlocked) return false;
      if (!needle) return true;
      return `${summary.number} ${summary.title} ${summary.theme} ${summary.description}`
        .toLowerCase()
        .includes(needle);
    });
  }, [filter, query, scoreBuckets, summaries]);

  const filterButtonClass = (value: Filter) =>
    `rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
      filter === value
        ? "bg-slate-900 text-white"
        : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <section
      aria-label="Exam collections"
      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_2px_18px_rgba(15,23,42,0.06)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">
            100 Full Exam Collections
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-slate-900">
            Collection Hub
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Collection 1 is open now. Complete all four skills in a collection
            with an average of at least 38/75 (B1) to unlock the next one.
            Every collection contains Reading, Listening, Writing, and
            Speaking.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
            <p className="font-mono text-base font-semibold text-slate-900 tabular-nums">
              {stats.unlocked}
            </p>
            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
              Unlocked
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 px-3 py-2 ring-1 ring-emerald-100">
            <p className="font-mono text-base font-semibold text-emerald-800 tabular-nums">
              {stats.passed}
            </p>
            <p className="text-[10px] font-medium uppercase tracking-wide text-emerald-700">
              Passed
            </p>
          </div>
          <div className="rounded-xl bg-blue-50 px-3 py-2 ring-1 ring-blue-100">
            <p className="font-mono text-base font-semibold text-blue-800 tabular-nums">
              {stats.inProgress}
            </p>
            <p className="text-[10px] font-medium uppercase tracking-wide text-blue-700">
              In progress
            </p>
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Search collections</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by number, title or theme…"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Collection filters">
          <button type="button" role="tab" aria-selected={filter === "all"} onClick={() => setFilter("all")} className={filterButtonClass("all")}>
            All 100
          </button>
          <button type="button" role="tab" aria-selected={filter === "unlocked"} onClick={() => setFilter("unlocked")} className={filterButtonClass("unlocked")}>
            Unlocked
          </button>
          <button type="button" role="tab" aria-selected={filter === "passed"} onClick={() => setFilter("passed")} className={filterButtonClass("passed")}>
            Passed
          </button>
          <button type="button" role="tab" aria-selected={filter === "locked"} onClick={() => setFilter("locked")} className={filterButtonClass("locked")}>
            Locked
          </button>
        </div>
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Showing {visible.length} of {summaries.length} collections
      </p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visible.map((summary) => {
          const bucket = scoreBuckets[summary.id];
          const completed = getCompletedSkillCount(bucket);
          const average = getCollectionAverage(bucket);
          const passed = isCollectionPassed(bucket);
          const unlocked = isCollectionUnlocked(summary.number, scoreBuckets);
          const isActive = summary.id === activeCollectionId;
          const progress = Math.round((completed / 4) * 100);
          const status = passed
            ? `${average}/75 · ${getCefrBandFromScore(Math.round(average))}`
            : completed === 4
              ? `Complete · ${average}/75 · Below B1`
              : completed > 0
                ? `${completed}/4 skills`
                : unlocked
                  ? "Not started"
                  : "Locked";

          return (
            <article
              key={summary.id}
              className={`flex flex-col rounded-2xl border p-4 shadow-sm transition-all ${
                isActive
                  ? "border-blue-300 bg-blue-50/60 ring-1 ring-blue-200"
                  : passed
                    ? "border-emerald-200 bg-emerald-50/50"
                    : unlocked
                      ? "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                      : "border-dashed border-slate-200 bg-slate-50/70"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                  {String(summary.number).padStart(3, "0")}
                </span>
                {passed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                ) : unlocked ? (
                  <Play className="h-4 w-4 text-blue-600" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                )}
              </div>

              <h3 className="mt-2 font-serif text-base font-semibold leading-snug text-slate-900">
                {summary.title}
              </h3>
              <p className="mt-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                {summary.theme} · {summary.cefrRange}
              </p>
              <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600">
                {summary.description}
              </p>

              <div className="mt-3">
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="font-medium">{status}</span>
                  <span className="font-mono tabular-nums">{completed}/4</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full ${passed ? "bg-emerald-500" : "bg-blue-600"}`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                {!unlocked ? (
                  <p className="flex items-center gap-1.5 text-[11px] leading-relaxed text-slate-500">
                    <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Pass Collection {String(summary.number - 1).padStart(3, "0")} at B1 or above to unlock.
                  </p>
                ) : isActive ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                    <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                    Current collection
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectCollection(summary.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 transition-colors hover:text-blue-900"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Open collection
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {visible.length === 0 && (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
          No collections match this search and filter.
        </div>
      )}
    </section>
  );
}
