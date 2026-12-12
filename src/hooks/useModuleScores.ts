import { useCallback, useEffect, useState } from "react";
import type { ModuleScore } from "../types/exam";

const STORAGE_KEY = "cefr-exam-studio:scores:v1";

export type ModuleScoreMap = Partial<Record<ModuleScore["module"], ModuleScore>>;

function isModuleScore(value: unknown): value is ModuleScore {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ModuleScore>;
  return (
    (candidate.module === "reading" ||
      candidate.module === "listening" ||
      candidate.module === "writing" ||
      candidate.module === "speaking") &&
    typeof candidate.scoreOutOf75 === "number" &&
    Number.isFinite(candidate.scoreOutOf75) &&
    typeof candidate.band === "string" &&
    typeof candidate.updatedAt === "number"
  );
}

function loadScores(): ModuleScoreMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const result: ModuleScoreMap = {};
    for (const entry of Object.values(parsed)) {
      if (isModuleScore(entry)) {
        result[entry.module] = entry;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function useModuleScores() {
  const [scoreMap, setScoreMap] = useState<ModuleScoreMap>(loadScores);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(scoreMap));
    } catch {
      // Storage can be blocked in private browsing; scoring still works in-session.
    }
  }, [scoreMap]);

  const recordScore = useCallback((score: ModuleScore) => {
    setScoreMap((prev) => ({ ...prev, [score.module]: score }));
  }, []);

  const resetScores = useCallback(() => {
    setScoreMap({});
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore blocked storage.
      }
    }
  }, []);

  return {
    scores: Object.values(scoreMap),
    recordScore,
    resetScores,
  };
}
