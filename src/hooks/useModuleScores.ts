import { useCallback, useEffect, useRef, useState } from "react";
import type { ModuleScore } from "../types/exam";
import {
  AccountApiError,
  clearAuthToken,
  clearRemoteScores,
  fetchMyAccount,
  loadAuthToken,
  loginAccount,
  registerAccount,
  saveAuthToken,
  saveRemoteScores,
  type AccountUser,
} from "../utils/accountApi";

const STORAGE_KEY = "cefr-exam-studio:scores:v1";

export type ModuleScoreMap = Partial<Record<ModuleScore["module"], ModuleScore>>;
type SaveState = "idle" | "saving" | "saved" | "error";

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
    candidate.scoreOutOf75 >= 0 &&
    candidate.scoreOutOf75 <= 75 &&
    typeof candidate.band === "string" &&
    typeof candidate.updatedAt === "number"
  );
}

function sanitizeScoreMap(raw: unknown): ModuleScoreMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: ModuleScoreMap = {};
  for (const entry of Object.values(raw)) {
    if (isModuleScore(entry)) {
      result[entry.module] = entry;
    }
  }
  return result;
}

function loadScores(): ModuleScoreMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return sanitizeScoreMap(JSON.parse(raw) as unknown);
  } catch {
    return {};
  }
}

function mergeScoreMaps(
  first: ModuleScoreMap,
  second: ModuleScoreMap
): ModuleScoreMap {
  const merged: ModuleScoreMap = { ...first };
  for (const score of Object.values(second)) {
    const existing = merged[score.module];
    if (!existing || score.updatedAt > existing.updatedAt) {
      merged[score.module] = score;
    }
  }
  return merged;
}

function describeAccountError(error: unknown): string {
  if (error instanceof AccountApiError) return error.message;
  return "The account request failed. Please try again.";
}

export function useModuleScores() {
  const [scoreMap, setScoreMap] = useState<ModuleScoreMap>(loadScores);
  const [token, setToken] = useState<string | null>(loadAuthToken);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(
    () => loadAuthToken() !== null
  );
  const [accountError, setAccountError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");

  const scoreMapRef = useRef<ModuleScoreMap>(scoreMap);
  const tokenRef = useRef<string | null>(token);
  const saveTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    scoreMapRef.current = scoreMap;
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(scoreMap));
    } catch {
      // Storage can be blocked in private browsing; scoring still works in-session.
    }
  }, [scoreMap]);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const applyRemoteScores = useCallback((raw: unknown): ModuleScoreMap => {
    const remote = sanitizeScoreMap(raw);
    const merged = mergeScoreMaps(scoreMapRef.current, remote);
    scoreMapRef.current = merged;
    setScoreMap(merged);
    return merged;
  }, []);

  const pushScoresNow = useCallback(
    async (activeToken: string, scores: ModuleScoreMap, reset = false) => {
      if (mountedRef.current) setSaveState("saving");
      try {
        if (reset) {
          await clearRemoteScores(activeToken);
        } else if (Object.keys(scores).length > 0) {
          await saveRemoteScores(activeToken, scores);
        }
        if (mountedRef.current) setSaveState("saved");
      } catch (error) {
        if (error instanceof AccountApiError && error.status === 401) {
          clearAuthToken();
          tokenRef.current = null;
          setToken(null);
          setUser(null);
          if (mountedRef.current) {
            setAccountError("Your session expired. Sign in again to sync scores.");
            setSaveState("error");
          }
          return;
        }
        if (mountedRef.current) {
          setAccountError(describeAccountError(error));
          setSaveState("error");
        }
      }
    },
    []
  );

  const queueRemoteSave = useCallback(
    (scores: ModuleScoreMap) => {
      const activeToken = tokenRef.current;
      if (!activeToken) return;
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      setSaveState("saving");
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void pushScoresNow(activeToken, scoreMapRef.current);
      }, 600);
    },
    [pushScoresNow]
  );

  useEffect(() => {
    const stored = tokenRef.current;
    if (!stored) {
      setIsAuthLoading(false);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const account = await fetchMyAccount(stored);
        if (cancelled) return;
        setUser(account.user);
        const merged = applyRemoteScores(account.scores);
        if (Object.keys(merged).length > 0) {
          await pushScoresNow(stored, merged);
        }
        if (!cancelled) setSaveState("saved");
      } catch (error) {
        if (cancelled) return;
        if (error instanceof AccountApiError && error.status === 401) {
          clearAuthToken();
          tokenRef.current = null;
          setToken(null);
        } else {
          setAccountError(describeAccountError(error));
        }
      } finally {
        if (!cancelled) setIsAuthLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [applyRemoteScores, pushScoresNow]);

  const finishAuth = useCallback(
    async (response: {
      token: string;
      user: AccountUser;
      scores: unknown;
    }) => {
      saveAuthToken(response.token);
      tokenRef.current = response.token;
      setToken(response.token);
      setUser(response.user);
      setAccountError(null);
      setSaveState("saved");
      const merged = applyRemoteScores(response.scores);
      if (Object.keys(merged).length > 0) {
        await pushScoresNow(response.token, merged);
      }
    },
    [applyRemoteScores, pushScoresNow]
  );

  const register = useCallback(
    async (input: {
      username: string;
      password: string;
      displayName?: string;
    }): Promise<boolean> => {
      setAccountError(null);
      try {
        const response = await registerAccount(input);
        await finishAuth(response);
        return true;
      } catch (error) {
        setAccountError(describeAccountError(error));
        return false;
      }
    },
    [finishAuth]
  );

  const login = useCallback(
    async (input: {
      username: string;
      password: string;
    }): Promise<boolean> => {
      setAccountError(null);
      try {
        const response = await loginAccount(input);
        await finishAuth(response);
        return true;
      } catch (error) {
        setAccountError(describeAccountError(error));
        return false;
      }
    },
    [finishAuth]
  );

  const logout = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    clearAuthToken();
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    setAccountError(null);
    setSaveState("idle");
  }, []);

  const recordScore = useCallback(
    (score: ModuleScore) => {
      const next = { ...scoreMapRef.current, [score.module]: score };
      scoreMapRef.current = next;
      setScoreMap(next);
      queueRemoteSave(next);
    },
    [queueRemoteSave]
  );

  const resetScores = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    scoreMapRef.current = {};
    setScoreMap({});
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore blocked storage.
      }
    }
    const activeToken = tokenRef.current;
    if (activeToken) {
      void pushScoresNow(activeToken, {}, true);
    }
  }, [pushScoresNow]);

  return {
    scores: Object.values(scoreMap),
    scoreMap,
    user,
    isAuthenticated: Boolean(user && token),
    isAuthLoading,
    accountError,
    saveState,
    register,
    login,
    logout,
    recordScore,
    resetScores,
    clearAccountError: () => setAccountError(null),
  };
}
