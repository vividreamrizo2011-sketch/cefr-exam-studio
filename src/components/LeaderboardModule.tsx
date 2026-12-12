import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Crown,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  LogIn,
  LogOut,
  Medal,
  RefreshCw,
  ShieldCheck,
  Trophy,
  UserPlus,
  UserRound,
} from "lucide-react";
import type { ModuleScore } from "../types/exam";
import { averageSkillScores } from "../utils/examLogic";
import {
  fetchLeaderboard,
  type AccountUser,
  type LeaderboardEntry,
  type LeaderboardResponse,
} from "../utils/accountApi";

const SKILLS: { key: string; label: string }[] = [
  { key: "reading", label: "Read" },
  { key: "listening", label: "List" },
  { key: "writing", label: "Write" },
  { key: "speaking", label: "Speak" },
];

function bandTone(band: string): string {
  if (band === "C1") return "bg-emerald-100 text-emerald-800 ring-emerald-200";
  if (band === "B2") return "bg-blue-100 text-blue-800 ring-blue-200";
  if (band === "B1") return "bg-amber-100 text-amber-800 ring-amber-200";
  return "bg-rose-100 text-rose-800 ring-rose-200";
}

function formatDate(timestamp: number): string {
  if (!timestamp) return "—";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(timestamp));
  } catch {
    return "—";
  }
}

function PodiumCard({
  entry,
  place,
}: {
  entry: LeaderboardEntry;
  place: 1 | 2 | 3;
}) {
  const Icon = place === 1 ? Crown : Medal;
  const tone =
    place === 1
      ? "border-amber-300 bg-gradient-to-b from-amber-50 to-white"
      : place === 2
        ? "border-slate-300 bg-gradient-to-b from-slate-50 to-white"
        : "border-orange-200 bg-gradient-to-b from-orange-50 to-white";
  const ring =
    place === 1 ? "bg-amber-400 text-amber-950" : place === 2 ? "bg-slate-300 text-slate-900" : "bg-orange-300 text-orange-950";
  return (
    <div
      className={`relative rounded-xl border p-4 text-center shadow-sm ${tone} ${
        place === 1 ? "sm:-mt-2" : ""
      }`}
    >
      <span
        className={`mx-auto inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${ring}`}
      >
        {place}
      </span>
      <Icon
        className={`mx-auto mt-2 h-5 w-5 ${
          place === 1 ? "text-amber-600" : place === 2 ? "text-slate-500" : "text-orange-500"
        }`}
        aria-hidden="true"
      />
      <p className="mt-1 truncate text-sm font-semibold text-slate-900">
        {entry.displayName}
      </p>
      <p className="truncate text-[10px] text-slate-500">@{entry.username}</p>
      <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
        {entry.overall}
        <span className="text-xs font-normal text-slate-400"> / 75</span>
      </p>
      <span
        className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${bandTone(
          entry.band
        )}`}
      >
        {entry.band}
      </span>
    </div>
  );
}

interface LeaderboardModuleProps {
  user: AccountUser | null;
  isAuthLoading: boolean;
  accountError: string | null;
  saveState: "idle" | "saving" | "saved" | "error";
  scores: ModuleScore[];
  collectionId?: string;
  collectionTitle?: string;
  collectionNumber?: number;
  onLogin: (input: { username: string; password: string }) => Promise<boolean>;
  onRegister: (input: {
    username: string;
    password: string;
    displayName?: string;
  }) => Promise<boolean>;
  onLogout: () => void;
  onClearError: () => void;
}

export function LeaderboardModule({
  user,
  isAuthLoading,
  accountError,
  saveState,
  scores,
  collectionId,
  collectionTitle,
  collectionNumber,
  onLogin,
  onRegister,
  onLogout,
  onClearError,
}: LeaderboardModuleProps) {
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const summary = useMemo(() => averageSkillScores(scores), [scores]);

  const loadLeaderboard = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await fetchLeaderboard(100, collectionId);
      setData(response);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Could not load the leaderboard right now."
      );
    } finally {
      setIsLoading(false);
    }
  }, [collectionId]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard, user?.id]);

  useEffect(() => {
    if (saveState === "saved") void loadLeaderboard();
  }, [saveState, loadLeaderboard]);

  const handleAuthSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    onClearError();
    try {
      const success =
        authMode === "login"
          ? await onLogin({ username: username.trim(), password })
          : await onRegister({
              username: username.trim().toLowerCase(),
              password,
              displayName: displayName.trim() || undefined,
            });
      if (success) {
        setPassword("");
        setDisplayName("");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const entries = data?.entries ?? [];
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);
  const myUsername = user?.username.toLowerCase();

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-r from-[#2a1d05] via-[#513707] to-[#7a5510] px-5 py-5 text-white shadow-[0_14px_35px_rgba(120,53,15,0.16)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
              <Trophy className="h-5 w-5 text-amber-300" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300">
                {collectionNumber
                  ? `Collection ${String(collectionNumber).padStart(3, "0")} ranking`
                  : "Best completed collection ranking"}
              </p>
              <h1 className="mt-0.5 font-serif text-xl font-semibold">
                Leaderboard &amp; Accounts
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-amber-50">
                {collectionTitle
                  ? `Create a free account to sync your scores and compare your ${collectionTitle} result with other learners. Complete all four skills in this collection to enter the ranking.`
                  : "Create a free account to sync your four skill scores and compare your best completed collection with other learners. Complete all four skills to enter the ranking."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadLeaderboard()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>
      </div>

      {data?.warning && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>{data.warning}</span>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section className="space-y-4">
          {isLoading && !data && (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-amber-600" aria-hidden="true" />
              <p className="mt-2 text-sm text-slate-600">Loading the leaderboard…</p>
            </div>
          )}

          {loadError && !isLoading && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            >
              <p className="font-semibold">Leaderboard unavailable</p>
              <p className="mt-1 text-xs">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadLeaderboard()}
                className="mt-3 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100"
              >
                Try again
              </button>
            </div>
          )}

          {!isLoading && !loadError && entries.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
              <Trophy className="mx-auto h-8 w-8 text-amber-500" aria-hidden="true" />
              <h2 className="mt-3 font-serif text-lg font-semibold text-slate-900">
                The first place is still open
              </h2>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                {collectionTitle
                  ? `No learner has completed all four skills in ${collectionTitle} yet. Finish Reading, Listening, Writing and Speaking, then create an account to claim the top spot.`
                  : "No learner has completed all four skills in a collection yet. Finish Reading, Listening, Writing and Speaking, then create an account to claim the top spot."}
              </p>
            </div>
          )}

          {podium.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_18px_rgba(15,23,42,0.06)]">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-semibold text-slate-900">
                  Top learners
                </h2>
                <span className="text-[11px] text-slate-500">
                  {entries.length} complete profile{entries.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {podium.map((entry) => (
                  <PodiumCard
                    key={entry.username}
                    entry={entry}
                    place={entry.rank as 1 | 2 | 3}
                  />
                ))}
              </div>
            </div>
          )}

          {entries.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)]">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <h2 className="font-serif text-lg font-semibold text-slate-900">
                  Full ranking
                </h2>
                <span className="text-[11px] text-slate-500">
                  Sorted by overall average
                </span>
              </div>

              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2 font-semibold">#</th>
                      <th className="px-3 py-2 font-semibold">Learner</th>
                      {SKILLS.map((skill) => (
                        <th key={skill.key} className="px-2 py-2 text-center font-semibold">
                          {skill.label}
                        </th>
                      ))}
                      <th className="px-3 py-2 text-right font-semibold">Overall</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {entries.map((entry) => {
                      const isMe = entry.username.toLowerCase() === myUsername;
                      return (
                        <tr
                          key={entry.username}
                          className={isMe ? "bg-amber-50" : "hover:bg-slate-50"}
                        >
                          <td className="px-3 py-2.5 font-mono font-semibold text-slate-500 tabular-nums">
                            {entry.rank}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="flex items-center gap-2">
                              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                                {entry.displayName.slice(0, 1).toUpperCase()}
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate font-semibold text-slate-900">
                                  {entry.displayName}
                                  {isMe && (
                                    <span className="ml-1.5 rounded bg-amber-200 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-900">
                                      You
                                    </span>
                                  )}
                                </span>
                                <span className="block truncate text-[10px] text-slate-400">
                                  @{entry.username}
                                </span>
                              </span>
                            </span>
                          </td>
                          {SKILLS.map((skill) => (
                            <td
                              key={skill.key}
                              className="px-2 py-2.5 text-center font-mono text-slate-700 tabular-nums"
                            >
                              {entry.scores[skill.key] ?? "—"}
                            </td>
                          ))}
                          <td className="px-3 py-2.5 text-right">
                            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                              {entry.overall}
                            </span>
                            <span
                              className={`ml-1.5 inline-flex rounded-full px-1.5 py-0.5 text-[9px] font-bold ring-1 ${bandTone(
                                entry.band
                              )}`}
                            >
                              {entry.band}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-slate-100 sm:hidden">
                {entries.map((entry) => {
                  const isMe = entry.username.toLowerCase() === myUsername;
                  return (
                    <div
                      key={entry.username}
                      className={`px-4 py-3 ${isMe ? "bg-amber-50" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-600">
                            {entry.rank}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {entry.displayName}
                              {isMe && (
                                <span className="ml-1.5 rounded bg-amber-200 px-1 py-0.5 text-[9px] font-bold uppercase text-amber-900">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[10px] text-slate-400">
                              @{entry.username} · {formatDate(entry.updatedAt)}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                            {entry.overall}
                          </p>
                          <span
                            className={`inline-flex rounded-full px-1.5 py-0.5 text-[9px] font-bold ring-1 ${bandTone(
                              entry.band
                            )}`}
                          >
                            {entry.band}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 grid grid-cols-4 gap-1 text-center">
                        {SKILLS.map((skill) => (
                          <div key={skill.key} className="rounded bg-slate-50 px-1 py-1">
                            <p className="text-[9px] uppercase text-slate-400">{skill.label}</p>
                            <p className="font-mono text-xs font-semibold text-slate-700">
                              {entry.scores[skill.key] ?? "—"}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-[10px] text-slate-500">
                {collectionTitle
                  ? `Ranking shows learners who completed all four skills in ${collectionTitle}. The overall score is that collection’s four-skill average out of 75.`
                  : "Ranking uses each learner’s best completed collection. The overall score is that collection’s four-skill average out of 75."}
              </p>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          {isAuthLoading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
              <Loader2 className="mx-auto h-5 w-5 animate-spin text-blue-600" aria-hidden="true" />
              <p className="mt-2 text-xs text-slate-500">Checking your session…</p>
            </div>
          ) : user ? (
            <section className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)]">
              <div className="bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-4 text-white">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-bold ring-1 ring-white/25">
                      {user.displayName.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{user.displayName}</p>
                      <p className="truncate text-[11px] text-emerald-100">@{user.username}</p>
                    </div>
                  </div>
                  <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-200" aria-hidden="true" />
                </div>
              </div>

              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                  <span className="text-[11px] font-medium text-slate-600">Overall result</span>
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {summary.completed > 0 ? `${summary.average}/75 · ${summary.band}` : "Not started"}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {SKILLS.map((skill) => {
                    const score = scores.find((item) => item.module === skill.key);
                    return (
                      <div
                        key={skill.key}
                        className="rounded-lg border border-slate-200 bg-white px-1 py-1.5 text-center"
                      >
                        <p className="text-[9px] uppercase tracking-wide text-slate-400">
                          {skill.label}
                        </p>
                        <p className="font-mono text-xs font-semibold text-slate-800">
                          {score?.scoreOutOf75 ?? "—"}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  {saveState === "saving" ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      Syncing scores to your account…
                    </>
                  ) : saveState === "error" ? (
                    <>
                      <AlertTriangle className="h-3 w-3 text-amber-600" aria-hidden="true" />
                      Could not sync. Try again after your next module.
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                      Scores sync automatically after every module.
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
                <p className="text-[10px] leading-relaxed text-slate-400">
                  Signing out keeps your scores on this device. Sign in again to
                  sync them back to your account.
                </p>
              </div>
            </section>
          ) : (
            <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)]">
              <div className="border-b border-slate-100 px-4 py-3">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("login");
                      onClearError();
                    }}
                    className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 ${
                      authMode === "login"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-500"
                    }`}
                  >
                    <LogIn className="h-3 w-3" aria-hidden="true" />
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("register");
                      onClearError();
                    }}
                    className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 ${
                      authMode === "register"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-500"
                    }`}
                  >
                    <UserPlus className="h-3 w-3" aria-hidden="true" />
                    Create account
                  </button>
                </div>
              </div>

              <form onSubmit={(event) => void handleAuthSubmit(event)} className="space-y-3 p-4">
                <p className="text-[11px] leading-relaxed text-slate-500">
                  {authMode === "login"
                    ? "Sign in to sync your four skill scores and join the ranking."
                    : "Create a free account. Your current scores on this device will be added automatically."}
                </p>

                <div>
                  <label htmlFor="account-username" className="block text-[11px] font-medium text-slate-700">
                    Username
                  </label>
                  <div className="relative mt-1">
                    <UserRound className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                    <input
                      id="account-username"
                      type="text"
                      required
                      minLength={3}
                      maxLength={20}
                      autoComplete="username"
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      placeholder="your_name"
                      className="w-full rounded-lg border border-slate-300 py-2 pl-8 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  {authMode === "register" && (
                    <p className="mt-1 text-[10px] text-slate-400">
                      3–20 lowercase letters, numbers or underscores.
                    </p>
                  )}
                </div>

                {authMode === "register" && (
                  <div>
                    <label htmlFor="account-display-name" className="block text-[11px] font-medium text-slate-700">
                      Display name <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      id="account-display-name"
                      type="text"
                      maxLength={30}
                      value={displayName}
                      onChange={(event) => setDisplayName(event.target.value)}
                      placeholder="How you appear on the leaderboard"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="account-password" className="block text-[11px] font-medium text-slate-700">
                    Password
                  </label>
                  <div className="relative mt-1">
                    <LockKeyhole className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                    <input
                      id="account-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={8}
                      maxLength={128}
                      autoComplete={authMode === "login" ? "current-password" : "new-password"}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder={authMode === "login" ? "Your password" : "At least 8 characters"}
                      className="w-full rounded-lg border border-slate-300 py-2 pl-8 pr-9 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {accountError && (
                  <div
                    role="alert"
                    className="flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] text-red-800"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {accountError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || !username.trim() || !password}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : authMode === "login" ? (
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                  )}
                  {isSubmitting
                    ? "Please wait…"
                    : authMode === "login"
                      ? "Sign in"
                      : "Create free account"}
                </button>

                <p className="text-[10px] leading-relaxed text-slate-400">
                  Accounts are optional. Your exam works without signing in. Only
                  your display name, username and scores are shown publicly; your
                  password is stored as a one-way hash.
                </p>
              </form>
            </section>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-xs font-semibold text-slate-700">How ranking works</h2>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-slate-500">
              <li>· Every skill is scored out of 75.</li>
              <li>· Your overall score is the average of all four skills.</li>
              <li>
                ·{" "}
                {collectionTitle
                  ? `Complete ${collectionTitle} profiles only: all four skills must be submitted.`
                  : "Complete collection profiles only: all four skills must be submitted."}
              </li>
              <li>· Official bands: 38–50 B1, 51–64 B2, 65–75 C1.</li>
              <li>· Ties are ordered by the earlier completion time.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
