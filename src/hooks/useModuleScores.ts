import { useCallback, useEffect, useRef, useState } from "react";
import type { CollectionScoreMap, ModuleScore, ModuleScoreMap } from "../types/exam";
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

const STORAGE_KEY_V2 = "cefr-exam-studio:scores:v2";
const LEGACY_STORAGE_KEY = "cefr-exam-studio:scores:v1";
export const DEFAULT_COLLECTION_ID = "collection-001";

type SaveState = "idle" | "saving" | "saved" | "error";

function isValidCollectionId(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = /^collection-(\d{3})$/.exec(value);
  if (!match) return false;
  const number = Number(match[1]);
  return Number.isInteger(number) && number >= 1 && number <= 100;
}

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

function sanitizeScoreMap(raw: unknown, collectionId = DEFAULT_COLLECTION_ID): ModuleScoreMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: ModuleScoreMap = {};
  for (const entry of Object.values(raw)) {
    if (!isModuleScore(entry)) continue;
    const entryCollectionId = isValidCollectionId(entry.collectionId)
      ? entry.collectionId
      : collectionId;
    result[entry.module] = { ...entry, collectionId: entryCollectionId };
  }
  return result;
}

function hasModuleScoreKeys(raw: unknown): boolean {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  return ["reading", "listening", "writing", "speaking"].some((module) =>
    Object.prototype.hasOwnProperty.call(raw, module)
  );
}

function sanitizeScoreBuckets(raw: unknown): CollectionScoreMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  const nested = (raw as { collections?: unknown }).collections;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    const result: CollectionScoreMap = {};
    for (const [collectionId, bucket] of Object.entries(nested)) {
      if (!isValidCollectionId(collectionId)) continue;
      const clean = sanitizeScoreMap(bucket, collectionId);
      if (Object.keys(clean).length > 0) result[collectionId] = clean;
    }
    return result;
  }

  // A nested response may use the collection IDs as its top-level keys.
  const direct: CollectionScoreMap = {};
  for (const [collectionId, bucket] of Object.entries(raw)) {
    if (!isValidCollectionId(collectionId)) continue;
    const clean = sanitizeScoreMap(bucket, collectionId);
    if (Object.keys(clean).length > 0) direct[collectionId] = clean;
  }
  if (Object.keys(direct).length > 0) return direct;

  // Legacy flat score maps belong to Collection 001.
  if (hasModuleScoreKeys(raw)) {
    const clean = sanitizeScoreMap(raw, DEFAULT_COLLECTION_ID);
    return Object.keys(clean).length > 0 ? { [DEFAULT_COLLECTION_ID]: clean } : {};
  }

  return {};
}

function loadScoreBuckets(): CollectionScoreMap {
  if (typeof window === "undefined") return {};
  try {
    const rawV2 = window.localStorage.getItem(STORAGE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as unknown;
      if (parsed && typeof parsed === "object") {
        const collections = (parsed as { collections?: unknown }).collections;
        return sanitizeScoreBuckets(collections ?? parsed);
      }
      return {};
    }

    const rawV1 = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!rawV1) return {};
    return sanitizeScoreBuckets(JSON.parse(rawV1) as unknown);
  } catch {
    return {};
  }
}

function mergeScoreMaps(first: ModuleScoreMap, second: ModuleScoreMap): ModuleScoreMap {
  const merged: ModuleScoreMap = { ...first };
  for (const score of Object.values(second)) {
    const existing = merged[score.module];
    if (!existing || score.updatedAt > existing.updatedAt) {
      merged[score.module] = score;
    }
  }
  return merged;
}

function mergeScoreBuckets(
  first: CollectionScoreMap,
  second: CollectionScoreMap
): CollectionScoreMap {
  const merged: CollectionScoreMap = { ...first };
  for (const [collectionId, bucket] of Object.entries(second)) {
    merged[collectionId] = mergeScoreMaps(first[collectionId] ?? {}, bucket);
  }
  return merged;
}

function describeAccountError(error: unknown): string {
  if (error instanceof AccountApiError) return error.message;
  return "The account request failed. Please try again.";
}

export function useModuleScores(activeCollectionId = DEFAULT_COLLECTION_ID) {
  const [scoreBuckets, setScoreBuckets] = useState<CollectionScoreMap>(loadScoreBuckets);
  const [token, setToken] = useState<string | null>(loadAuthToken);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(
    () => loadAuthToken() !== null
  );
  const [accountError, setAccountError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");

  const scoreBucketsRef = useRef<CollectionScoreMap>(scoreBuckets);
  const tokenRef = useRef<string | null>(token);
  const activeCollectionIdRef = useRef(activeCollectionId);
  const dirtyCollectionIdsRef = useRef<Set<string>>(new Set());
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
    activeCollectionIdRef.current = activeCollectionId;
  }, [activeCollectionId]);

  useEffect(() => {
    scoreBucketsRef.current = scoreBuckets;
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY_V2,
        JSON.stringify({ version: 2, collections: scoreBuckets })
      );
    } catch {
      // Storage can be blocked in private browsing; scoring still works in-session.
    }
  }, [scoreBuckets]);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const applyRemoteScores = useCallback((rawScores: unknown, rawCollectionScores?: unknown) => {
    const remote = sanitizeScoreBuckets(rawCollectionScores);
    if (hasModuleScoreKeys(rawScores)) {
      const defaultBucket = sanitizeScoreMap(rawScores, DEFAULT_COLLECTION_ID);
      remote[DEFAULT_COLLECTION_ID] = mergeScoreMaps(
        remote[DEFAULT_COLLECTION_ID] ?? {},
        defaultBucket
      );
    }
    const merged = mergeScoreBuckets(scoreBucketsRef.current, remote);
    scoreBucketsRef.current = merged;
    setScoreBuckets(merged);
    return merged;
  }, []);

  const handleSaveError = useCallback((error: unknown) => {
    if (error instanceof AccountApiError && error.status === 401) {
      clearAuthToken();
      tokenRef.current = null;
      if (mountedRef.current) {
        setToken(null);
        setUser(null);
        setAccountError("Your session expired. Sign in again to sync scores.");
        setSaveState("error");
      }
      return;
    }
    if (mountedRef.current) {
      setAccountError(describeAccountError(error));
      setSaveState("error");
    }
  }, []);

  const pushCollectionNow = useCallback(
    async (activeToken: string, collectionId: string, reset = false) => {
      if (mountedRef.current) setSaveState("saving");
      try {
        if (reset) {
          await clearRemoteScores(activeToken, collectionId);
        } else {
          const bucket = scoreBucketsRef.current[collectionId] ?? {};
          if (Object.keys(bucket).length > 0) {
            await saveRemoteScores(activeToken, bucket, collectionId);
          }
        }
        dirtyCollectionIdsRef.current.delete(collectionId);
        if (mountedRef.current) setSaveState("saved");
      } catch (error) {
        handleSaveError(error);
      }
    },
    [handleSaveError]
  );

  const flushDirtyScores = useCallback(
    async (activeToken: string) => {
      const queue = [...dirtyCollectionIdsRef.current];
      while (queue.length > 0) {
        const collectionId = queue.shift();
        if (!collectionId) continue;
        const bucketBefore = scoreBucketsRef.current[collectionId];
        await pushCollectionNow(activeToken, collectionId);
        if (scoreBucketsRef.current[collectionId] !== bucketBefore) {
          dirtyCollectionIdsRef.current.add(collectionId);
          queue.push(collectionId);
        }
      }
    },
    [pushCollectionNow]
  );

  const queueRemoteSave = useCallback(
    (collectionId: string) => {
      const activeToken = tokenRef.current;
      if (!activeToken) return;
      dirtyCollectionIdsRef.current.add(collectionId);
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      setSaveState("saving");
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void flushDirtyScores(activeToken);
      }, 600);
    },
    [flushDirtyScores]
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
        const localCollectionIds = Object.keys(scoreBucketsRef.current);
        applyRemoteScores(account.scores, account.collectionScores);
        for (const collectionId of localCollectionIds) {
          dirtyCollectionIdsRef.current.add(collectionId);
        }
        if (dirtyCollectionIdsRef.current.size > 0) {
          await flushDirtyScores(stored);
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
  }, [applyRemoteScores, flushDirtyScores]);

  const finishAuth = useCallback(
    async (response: {
      token: string;
      user: AccountUser;
      scores: unknown;
      collectionScores?: unknown;
    }) => {
      saveAuthToken(response.token);
      tokenRef.current = response.token;
      setToken(response.token);
      setUser(response.user);
      setAccountError(null);
      setSaveState("saved");
      const localCollectionIds = Object.keys(scoreBucketsRef.current);
      applyRemoteScores(response.scores, response.collectionScores);
      for (const collectionId of localCollectionIds) {
        dirtyCollectionIdsRef.current.add(collectionId);
      }
      if (dirtyCollectionIdsRef.current.size > 0) {
        await flushDirtyScores(response.token);
      }
    },
    [applyRemoteScores, flushDirtyScores]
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
    dirtyCollectionIdsRef.current.clear();
    clearAuthToken();
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    setAccountError(null);
    setSaveState("idle");
  }, []);

  const recordScore = useCallback(
    (score: ModuleScore) => {
      const collectionId = isValidCollectionId(score.collectionId)
        ? score.collectionId
        : activeCollectionIdRef.current;
      const normalized: ModuleScore = { ...score, collectionId };
      const currentBucket = scoreBucketsRef.current[collectionId] ?? {};
      const nextBucket = { ...currentBucket, [normalized.module]: normalized };
      const nextBuckets = { ...scoreBucketsRef.current, [collectionId]: nextBucket };
      scoreBucketsRef.current = nextBuckets;
      setScoreBuckets(nextBuckets);
      queueRemoteSave(collectionId);
    },
    [queueRemoteSave]
  );

  const resetCollection = useCallback(
    (collectionId = activeCollectionIdRef.current) => {
      const targetId = isValidCollectionId(collectionId)
        ? collectionId
        : DEFAULT_COLLECTION_ID;
      dirtyCollectionIdsRef.current.delete(targetId);
      const nextBuckets = { ...scoreBucketsRef.current };
      delete nextBuckets[targetId];
      scoreBucketsRef.current = nextBuckets;
      setScoreBuckets(nextBuckets);

      const activeToken = tokenRef.current;
      if (activeToken) {
        void pushCollectionNow(activeToken, targetId, true);
      }
    },
    [pushCollectionNow]
  );

  const activeScoreMap = scoreBuckets[activeCollectionId] ?? {};

  return {
    scores: Object.values(activeScoreMap),
    scoreMap: activeScoreMap,
    scoreBuckets,
    activeCollectionId,
    user,
    isAuthenticated: Boolean(user && token),
    isAuthLoading,
    accountError,
    saveState,
    register,
    login,
    logout,
    recordScore,
    resetCollection,
    resetScores: resetCollection,
    clearAccountError: () => setAccountError(null),
  };
}
