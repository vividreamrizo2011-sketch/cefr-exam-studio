import { useState } from "react";
import { DictionaryModule } from "./components/DictionaryModule";
import { ListeningModule } from "./components/ListeningModule";
import { OverviewLanding } from "./components/OverviewLanding";
import { ReadingModule } from "./components/ReadingModule";
import { ResultsDashboard } from "./components/ResultsDashboard";
import { SpeakingModule } from "./components/SpeakingModule";
import { WritingModule } from "./components/WritingModule";
import { useModuleScores } from "./hooks/useModuleScores";
import type { ModuleId } from "./types/exam";
import { averageSkillScores } from "./utils/examLogic";

const NAV_ITEMS: { id: Exclude<ModuleId, "overview">; label: string }[] = [
  { id: "reading", label: "Reading" },
  { id: "listening", label: "Listening" },
  { id: "writing", label: "Writing" },
  { id: "speaking", label: "Speaking" },
  { id: "dictionary", label: "Dictionary" },
];

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const mod = params.get("module") as ModuleId | null;
      if (
        mod === "reading" ||
        mod === "listening" ||
        mod === "writing" ||
        mod === "speaking" ||
        mod === "dictionary"
      ) {
        return mod;
      }
      if (params.get("autostart") === "1") {
        return "reading";
      }
    }
    return "overview";
  });

  const { scores, recordScore, resetScores } = useModuleScores();
  const overall = averageSkillScores(scores);

  return (
    <div className="min-h-screen bg-transparent text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-white/10 bg-gradient-to-r from-[#081426] via-[#0b2447] to-[#0f3a5f] text-white shadow-[0_10px_35px_rgba(8,20,38,0.25)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveModule("overview")}
            className="font-serif text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            CEFR Exam Studio
            <span className="ml-2 hidden align-middle font-sans text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300 lg:inline">
              B1–C1
            </span>
          </button>

          {/* Zone 2: 5 concise single-line navigation links */}
          <nav
            aria-label="Exam modules navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveModule(item.id)}
                  className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? "border-amber-400 text-white"
                      : "border-transparent hover:border-white/40 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: overall band + 1 primary action */}
          <div className="flex shrink-0 items-center gap-3">
            {overall.completed > 0 && (
              <button
                type="button"
                onClick={() => setActiveModule("overview")}
                className="hidden rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-right backdrop-blur transition-colors hover:bg-white/15 sm:block"
                aria-label={`Overall result: ${overall.average} out of 75, band ${overall.band}, ${overall.completed} of 4 skills completed`}
              >
                <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-300">
                  Overall · {overall.completed}/4 skills
                </span>
                <span className="block font-mono text-xs font-semibold text-white tabular-nums">
                  {overall.average}/75 · {overall.band}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setActiveModule(
                  activeModule === "overview" ? "reading" : "overview"
                )
              }
              className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 shadow-sm transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
            >
              {activeModule === "overview" ? "Start Exam" : "All Modules"}
            </button>
          </div>
        </div>

        {/* Mobile secondary navigation bar */}
        <nav
          aria-label="Mobile exam modules navigation"
          className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-white/10 px-4 py-2 text-xs font-medium text-slate-300"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveModule(item.id)}
                className={`border-b-2 py-1 whitespace-nowrap shrink-0 ${
                  isActive
                    ? "border-amber-400 text-white"
                    : "border-transparent"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {activeModule === "overview" && (
          <OverviewLanding onSelectModule={setActiveModule}>
            <ResultsDashboard scores={scores} onReset={resetScores} />
          </OverviewLanding>
        )}
        {activeModule === "reading" && <ReadingModule onScore={recordScore} />}
        {activeModule === "listening" && (
          <ListeningModule onScore={recordScore} />
        )}
        {activeModule === "writing" && <WritingModule onScore={recordScore} />}
        {activeModule === "speaking" && <SpeakingModule onScore={recordScore} />}
        {activeModule === "dictionary" && <DictionaryModule />}
      </main>
    </div>
  );
}
