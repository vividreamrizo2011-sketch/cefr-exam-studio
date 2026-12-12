const TOKEN_STORAGE_KEY = "cefr-exam-studio:auth-token:v1";
const REQUEST_TIMEOUT_MS = 15_000;

export interface AccountUser {
  id: string;
  username: string;
  displayName: string;
  createdAt: number;
}

export interface AccountAuthResponse {
  token: string;
  user: AccountUser;
  scores: unknown;
  collectionScores?: unknown;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  displayName: string;
  overall: number;
  band: string;
  scores: Record<string, number | null>;
  bands: Record<string, string | null>;
  updatedAt: number;
  collectionId?: string;
  collectionNumber?: number;
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  total: number;
  storage: "file" | "postgres";
  warning: string | null;
}

export interface ApiHealth {
  ok: boolean;
  accounts: boolean;
  storage: "file" | "postgres";
  warning: string | null;
}

export class AccountApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "AccountApiError";
    this.status = status;
  }
}

export function loadAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveAuthToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // The in-memory session still works for this tab.
  }
}

export function clearAuthToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore blocked storage.
  }
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  token?: string | null
): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS
  );

  try {
    const response = await fetch(`/api${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
      signal: controller.signal,
    });

    const text = await response.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }
    const isJson = payload !== null && typeof payload === "object";

    if (!response.ok) {
      const detail =
        isJson && "error" in (payload as object)
          ? String((payload as { error?: unknown }).error ?? "")
          : "";
      if (!detail && !isJson) {
        throw new AccountApiError(
          "Accounts and the leaderboard need the full app server. This static deployment does not include them.",
          response.status
        );
      }
      throw new AccountApiError(
        detail || `Account request failed with status ${response.status}.`,
        response.status
      );
    }
    if (!isJson) {
      throw new AccountApiError(
        "The account server is not available on this deployment. Accounts and the leaderboard need the full app server."
      );
    }
    return payload as T;
  } catch (error) {
    if (error instanceof AccountApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new AccountApiError("The server took too long to respond.");
    }
    throw new AccountApiError(
      "Could not reach the account server. Check your connection and try again."
    );
  } finally {
    window.clearTimeout(timeout);
  }
}

function requireJsonResponse<T>(
  payload: unknown,
  message: string
): asserts payload is T {
  if (!payload || typeof payload !== "object") {
    throw new AccountApiError(message);
  }
}

export async function registerAccount(input: {
  username: string;
  password: string;
  displayName?: string;
}): Promise<AccountAuthResponse> {
  const payload = await requestJson<AccountAuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
  requireJsonResponse<AccountAuthResponse>(
    payload,
    "Accounts need the full Node server version of this site. The static Netlify build cannot create accounts."
  );
  if (typeof payload.token !== "string" || !payload.user) {
    throw new AccountApiError(
      "Accounts need the full Node server version of this site. The static Netlify build cannot create accounts."
    );
  }
  return payload;
}

export async function loginAccount(input: {
  username: string;
  password: string;
}): Promise<AccountAuthResponse> {
  const payload = await requestJson<AccountAuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
  requireJsonResponse<AccountAuthResponse>(
    payload,
    "Accounts need the full Node server version of this site. The static Netlify build cannot sign users in."
  );
  if (typeof payload.token !== "string" || !payload.user) {
    throw new AccountApiError(
      "Accounts need the full Node server version of this site. The static Netlify build cannot sign users in."
    );
  }
  return payload;
}

export async function fetchMyAccount(
  token: string
): Promise<{ user: AccountUser; scores: unknown; collectionScores?: unknown }> {
  const payload = await requestJson<{
    user: AccountUser;
    scores: unknown;
    collectionScores?: unknown;
  }>("/auth/me", {}, token);
  requireJsonResponse<{
    user: AccountUser;
    scores: unknown;
    collectionScores?: unknown;
  }>(
    payload,
    "The account server is not available on this deployment."
  );
  if (!payload.user || typeof payload.user.id !== "string") {
    throw new AccountApiError(
      "The account server is not available on this deployment."
    );
  }
  return payload;
}

export async function saveRemoteScores(
  token: string,
  scores: unknown,
  collectionId?: string
): Promise<{ scores: unknown; collectionScores?: unknown; updatedAt: number }> {
  const suffix = collectionId ? `?collection=${encodeURIComponent(collectionId)}` : "";
  const payload = await requestJson<{
    scores: unknown;
    collectionScores?: unknown;
    updatedAt: number;
  }>(
    `/scores${suffix}`,
    { method: "POST", body: JSON.stringify({ scores, collectionId }) },
    token
  );
  requireJsonResponse<{ scores: unknown; updatedAt: number }>(
    payload,
    "The account server did not save the scores. Make sure you are using the full Node server build."
  );
  return payload;
}

export async function clearRemoteScores(
  token: string,
  collectionId?: string
): Promise<void> {
  const suffix = collectionId
    ? `?collection=${encodeURIComponent(collectionId)}`
    : "";
  const payload = await requestJson<{ scores: unknown }>(
    `/scores${suffix}`,
    { method: "DELETE" },
    token
  );
  requireJsonResponse<{ scores: unknown }>(
    payload,
    "The account server did not clear the scores. Make sure you are using the full Node server build."
  );
}

export async function fetchLeaderboard(
  limit = 50,
  collectionId?: string
): Promise<LeaderboardResponse> {
  const suffix = collectionId
    ? `&collection=${encodeURIComponent(collectionId)}`
    : "";
  const payload = await requestJson<LeaderboardResponse>(
    `/leaderboard?limit=${limit}${suffix}`
  );
  requireJsonResponse<LeaderboardResponse>(
    payload,
    "The leaderboard needs the full Node server version of this site. The static Netlify build cannot load it."
  );
  if (!Array.isArray(payload.entries)) {
    throw new AccountApiError(
      "The leaderboard needs the full Node server version of this site. The static Netlify build cannot load it."
    );
  }
  return payload;
}

export async function fetchApiHealth(): Promise<ApiHealth> {
  const payload = await requestJson<ApiHealth>("/health");
  requireJsonResponse<ApiHealth>(
    payload,
    "The account server is not available on this deployment."
  );
  return payload;
}
