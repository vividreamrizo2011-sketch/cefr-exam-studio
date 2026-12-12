import type {
  ChoiceQuestion,
  ExamScoreResult,
  GapSegment,
  ModuleScore,
  ProctoringState,
} from "../types/exam";

export const VIOLATION_DEBOUNCE_MS = 350;
export const LISTENING_TRANSFER_SECONDS = 120; // 2 minutes answer transfer
export const READING_EXAM_SECONDS = 60 * 60; // Strict 60-minute countdown
export const SKILL_MAX_SCORE = 75;

export function createInitialProctoringState(): ProctoringState {
  return {
    violations: 0,
    lastViolationAt: 0,
    warningOpen: false,
    lockedReason: null,
  };
}

/**
 * Pure state transition for anti-cheating strict mode:
 * - Debounces rapid duplicate blur + visibilitychange events from a single tab switch.
 * - Violation 1: opens strict warning modal.
 * - Violation 2+: locks and auto-submits the exam.
 */
export function applyProctoringViolation(
  state: ProctoringState,
  nowMs: number,
  reason = "Tab switch or window focus loss detected"
): {
  nextState: ProctoringState;
  outcome: "ignored_debounce" | "warning" | "locked";
} {
  if (state.lockedReason !== null) {
    return { nextState: state, outcome: "ignored_debounce" };
  }
  if (
    state.lastViolationAt > 0 &&
    nowMs - state.lastViolationAt < VIOLATION_DEBOUNCE_MS
  ) {
    return { nextState: state, outcome: "ignored_debounce" };
  }

  const nextViolations = state.violations + 1;

  if (nextViolations === 1) {
    return {
      outcome: "warning",
      nextState: {
        violations: 1,
        lastViolationAt: nowMs,
        warningOpen: true,
        lockedReason: null,
      },
    };
  }

  return {
    outcome: "locked",
    nextState: {
      violations: nextViolations,
      lastViolationAt: nowMs,
      warningOpen: false,
      lockedReason: `${reason} (2nd integrity violation — exam auto-locked & submitted).`,
    },
  };
}

export function normalizeGapAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[.,;:!?]+$/g, "")
    .replace(/\s+/g, " ");
}

/**
 * Official CEFR Multilevel bands for a single skill scored out of 75.
 * Below 38 = does not confirm B1; 38–50 = B1; 51–64 = B2; 65–75 = C1.
 */
export function getCefrBandFromScore(scoreOutOf75: number): string {
  if (scoreOutOf75 >= 65) return "C1";
  if (scoreOutOf75 >= 51) return "B2";
  if (scoreOutOf75 >= 38) return "B1";
  return "Below B1";
}

export function scaleToSeventyFive(correctCount: number, totalCount: number): number {
  if (totalCount <= 0) return 0;
  return Math.round((correctCount / totalCount) * SKILL_MAX_SCORE);
}

export function estimateCefrBand(percentage: number): string {
  return getCefrBandFromScore(Math.round((percentage / 100) * SKILL_MAX_SCORE));
}

export function scoreObjectiveItems(
  questions: ChoiceQuestion[],
  gapSegments: GapSegment[],
  choiceAnswers: Record<string, string>,
  gapAnswers: Record<string, string>
): ExamScoreResult {
  const itemResults: ExamScoreResult["itemResults"] = {};
  let correctCount = 0;
  let totalCount = 0;

  for (const q of questions) {
    totalCount += 1;
    const userAnswer = (choiceAnswers[q.id] ?? "").trim().toUpperCase();
    const isCorrect = userAnswer === q.correctKey.toUpperCase();
    if (isCorrect) correctCount += 1;
    itemResults[q.id] = {
      isCorrect,
      userAnswer: userAnswer || "—",
      correctAnswer: q.correctKey,
    };
  }

  for (const seg of gapSegments) {
    if (seg.type !== "gap" || !seg.gapId) continue;
    totalCount += 1;
    const rawUser = gapAnswers[seg.gapId] ?? "";
    const normalized = normalizeGapAnswer(rawUser);
    const accepted = (seg.acceptedAnswers ?? []).map(normalizeGapAnswer);
    const isCorrect = normalized.length > 0 && accepted.includes(normalized);
    if (isCorrect) correctCount += 1;
    itemResults[seg.gapId] = {
      isCorrect,
      userAnswer: rawUser.trim() || "—",
      correctAnswer: seg.acceptedAnswers?.[0] ?? "",
    };
  }

  const percentage =
    totalCount === 0 ? 0 : Math.round((correctCount / totalCount) * 100);
  const scoreOutOf75 = scaleToSeventyFive(correctCount, totalCount);

  return {
    correctCount,
    totalCount,
    percentage,
    scoreOutOf75,
    estimatedBand: getCefrBandFromScore(scoreOutOf75),
    itemResults,
  };
}

export function computeListeningDurationSeconds(
  audioDurationSeconds: number,
  plays = 2
): number {
  const safeAudio =
    Number.isFinite(audioDurationSeconds) && audioDurationSeconds > 0
      ? Math.ceil(audioDurationSeconds)
      : 90;
  const safePlays = plays === 1 ? 1 : 2;
  return safeAudio * safePlays + LISTENING_TRANSFER_SECONDS;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function getWordTargetStatus(
  words: number,
  min: number,
  max: number
): "empty" | "under" | "on_target" | "over" {
  if (words === 0) return "empty";
  if (words < min) return "under";
  if (words > max) return "over";
  return "on_target";
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function averageSkillScores(scores: ModuleScore[]): {
  average: number;
  band: string;
  completed: number;
} {
  if (scores.length === 0) {
    return { average: 0, band: "Not started", completed: 0 };
  }
  const total = scores.reduce((sum, item) => sum + item.scoreOutOf75, 0);
  const average = Math.round((total / scores.length) * 10) / 10;
  return {
    average,
    band: getCefrBandFromScore(Math.round(average)),
    completed: scores.length,
  };
}

export interface ArticleToken {
  text: string;
  isWord: boolean;
  cleanWord: string;
}

export function tokenizeArticleParagraph(paragraph: string): ArticleToken[] {
  const parts = paragraph.split(/([A-Za-z][A-Za-z'’-]*)/g);
  return parts
    .filter((part) => part.length > 0)
    .map((part) => {
      const isWord = /^[A-Za-z][A-Za-z'’-]*$/.test(part);
      return {
        text: part,
        isWord,
        cleanWord: isWord ? part.replace(/^['’]+|['’]+$/g, "") : "",
      };
    });
}
