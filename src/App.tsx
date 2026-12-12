import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { AiTutorModule } from "./components/AiTutorModule";
import { CollectionHub } from "./components/CollectionHub";
import { DictionaryModule } from "./components/DictionaryModule";
import { LeaderboardModule } from "./components/LeaderboardModule";
import { ListeningModule } from "./components/ListeningModule";
import { OverviewLanding } from "./components/OverviewLanding";
import { ReadingModule } from "./components/ReadingModule";
import { ResultsDashboard } from "./components/ResultsDashboard";
import { SpeakingModule } from "./components/SpeakingModule";
import { WritingModule } from "./components/WritingModule";
import { collectionNumberFromId } from "./data/collectionCatalog";
import {
  COLLECTION_SUMMARIES,
  getCollectionById,
  getCollectionByNumber,
  getDefaultCollectionId,
} from "./data/collectionFactory";
import { useModuleScores } from "./hooks/useModuleScores";
import type { ModuleId, ModuleScore } from "./types/exam";
import { averageSkillScores } from "./utils/examLogic";
import {
  getHighestUnlockedCollectionNumber,
  isCollectionUnlocked,
} from "./utils/progression";

const SELECTED_COLLECTION_STORAGE_KEY =
  "cefr-exam-studio:selected-collection:v1";

const NAV_ITEMS: { id: Exclude<ModuleId, "overview">; label: string }[] = [
  { id: "reading", label: "Reading" },
  { id: "listening", label: "Listening" },
  { id: "writing", label: "Writing" },
  { id: "speaking", label: "Speaking" },
  { id: "collections", label: "Collections" },
  { id: "dictionary", label: "Dictionary" },
  { id: "tutor", label: "AI Tutor" },
  { id: "leaderboard", label: "Leaderboard" },
];

function getInitialSelectedCollectionId(): string {
  if (typeof window === "undefined") return getDefaultCollectionId();
  const params = new URLSearchParams(window.location.search);
  const requested = params.get("collection");
  if (requested && getCollectionById(requested)) return requested;
  try {
    const stored = window.localStorage.getItem(SELECTED_COLLECTION_STORAGE_KEY);
    if (stored && getCollectionById(stored)) return stored;
  } catch {
    // Ignore blocked storage.
  }
  return getDefaultCollectionId();
}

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
        mod === "collections" ||
        mod === "dictionary" ||
        mod === "tutor" ||
        mod === "leaderboard"
      ) {
        return mod;
      }
      if (params.get("autostart") === "1") {
        return "reading";
      }
    }
    return "overview";
  });

  const [selectedCollectionId, setSelectedCollectionId] = useState<string>(
    getInitialSelectedCollectionId
  );

  const {
    scoreBuckets,
    recordScore,
    resetCollection,
    user,
    isAuthLoading,
    accountError,
    saveState,
    register,
    login,
    logout,
    clearAccountError,
  } = useModuleScores(selectedCollectionId);

  const selectedCollectionNumber =
    collectionNumberFromId(selectedCollectionId) ?? 1;
  const effectiveCollectionId = isCollectionUnlocked(
    selectedCollectionNumber,
    scoreBuckets
  )
    ? selectedCollectionId
    : COLLECTION_SUMMARIES[
        getHighestUnlockedCollectionNumber(
          COLLECTION_SUMMARIES.length,
          scoreBuckets
        ) - 1
      ]?.id ?? getDefaultCollectionId();
  const activeCollection =
    getCollectionById(effectiveCollectionId) ?? getCollectionByNumber(1)!;
  const activeScores = Object.values(
    scoreBuckets[activeCollection.id] ?? {}
  );
  const overall = averageSkillScores(activeScores);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SELECTED_COLLECTION_STORAGE_KEY,
        selectedCollectionId
      );
    } catch {
      // Ignore blocked storage.
    }
    const params = new URLSearchParams(window.location.search);
    params.set("collection", selectedCollectionId);
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`
    );
  }, [selectedCollectionId]);

  const handleSelectCollection = (collectionId: string) => {
    const number = collectionNumberFromId(collectionId);
    if (!number || !getCollectionById(collectionId)) return;
    if (!isCollectionUnlocked(number, scoreBuckets)) return;
    setSelectedCollectionId(collectionId);
    setActiveModule("overview");
  };

  const recordActiveScore = (score: ModuleScore) => {
    recordScore({ ...score, collectionId: activeCollection.id });
  };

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

          {/* Zone 2: concise single-line module navigation */}
          <nav
            aria-label="Exam modules navigation"
            className="hidden xl:flex items-center gap-4 text-[13px] font-medium text-slate-300"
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

          {/* Zone 3: account, overall band + 1 primary action */}
          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveModule("leaderboard")}
              aria-label={
                user
                  ? `Signed in as ${user.displayName}. Open leaderboard and account`
                  : "Sign in or create a free account"
              }
              title={user ? `@${user.username}` : "Sign in or create an account"}
              className="hidden items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-xs font-medium text-white backdrop-blur transition-colors hover:bg-white/15 sm:inline-flex"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/30">
                {user ? (
                  <span className="text-[10px] font-bold text-amber-100">
                    {user.displayName.slice(0, 1).toUpperCase()}
                  </span>
                ) : (
                  <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </span>
              <span className="hidden max-w-[110px] truncate md:inline xl:hidden">
                {user ? user.displayName : "Sign in"}
              </span>
            </button>

            {overall.completed > 0 && (
              <button
                type="button"
                onClick={() => setActiveModule("overview")}
                className="hidden rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-right backdrop-blur transition-colors hover:bg-white/15 sm:block"
                aria-label={`Overall result: ${overall.average} out of 75, band ${overall.band}, ${overall.completed} of 4 skills completed`}
              >
                <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-300">
                  Collection {String(activeCollection.number).padStart(3, "0")} ·{" "}
                  {overall.completed}/4 skills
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
          className="flex xl:hidden items-center gap-4 overflow-x-auto border-t border-white/10 px-4 py-2 text-xs font-medium text-slate-300"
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
          <OverviewLanding
            onSelectModule={setActiveModule}
            activeCollectionNumber={activeCollection.number}
            activeCollectionTitle={activeCollection.title}
            totalCollections={COLLECTION_SUMMARIES.length}
          >
            <CollectionHub
              summaries={COLLECTION_SUMMARIES}
              scoreBuckets={scoreBuckets}
              activeCollectionId={activeCollection.id}
              onSelectCollection={handleSelectCollection}
            />
            <ResultsDashboard
              scores={activeScores}
              collectionNumber={activeCollection.number}
              collectionTitle={activeCollection.title}
              totalCollections={COLLECTION_SUMMARIES.length}
              onReset={() => resetCollection(activeCollection.id)}
            />
          </OverviewLanding>
        )}
        {activeModule === "collections" && (
          <CollectionHub
            summaries={COLLECTION_SUMMARIES}
            scoreBuckets={scoreBuckets}
            activeCollectionId={activeCollection.id}
            onSelectCollection={handleSelectCollection}
          />
        )}
        {activeModule === "reading" && (
          <ReadingModule
            key={`${activeCollection.id}-reading`}
            parts={activeCollection.reading.parts}
            totalQuestions={activeCollection.reading.totalQuestions}
            collectionId={activeCollection.id}
            collectionTitle={activeCollection.title}
            onScore={recordActiveScore}
          />
        )}
        {activeModule === "listening" && (
          <ListeningModule
            key={`${activeCollection.id}-listening`}
            parts={activeCollection.listening.parts}
            totalQuestions={activeCollection.listening.totalQuestions}
            script={activeCollection.listening.script}
            audioFile={activeCollection.listening.audioFile}
            audioPlays={activeCollection.listening.audioPlays}
            estimatedSeconds={activeCollection.listening.estimatedSeconds}
            collectionId={activeCollection.id}
            collectionTitle={activeCollection.title}
            onScore={recordActiveScore}
          />
        )}
        {activeModule === "writing" && (
          <WritingModule
            key={`${activeCollection.id}-writing`}
            tasks={activeCollection.writing}
            collectionId={activeCollection.id}
            collectionTitle={activeCollection.title}
            onScore={recordActiveScore}
          />
        )}
        {activeModule === "speaking" && (
          <SpeakingModule
            key={`${activeCollection.id}-speaking`}
            parts={activeCollection.speaking}
            collectionId={activeCollection.id}
            collectionTitle={activeCollection.title}
            onScore={recordActiveScore}
          />
        )}
        {activeModule === "dictionary" && <DictionaryModule />}
        {activeModule === "tutor" && <AiTutorModule />}
        {activeModule === "leaderboard" && (
          <LeaderboardModule
            user={user}
            isAuthLoading={isAuthLoading}
            accountError={accountError}
            saveState={saveState}
            scores={activeScores}
            collectionId={activeCollection.id}
            collectionTitle={activeCollection.title}
            collectionNumber={activeCollection.number}
            onLogin={login}
            onRegister={register}
            onLogout={logout}
            onClearError={clearAccountError}
          />
        )}
      </main>
    </div>
  );
}
