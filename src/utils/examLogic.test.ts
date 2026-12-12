import test from "node:test";
import assert from "node:assert/strict";
import {
  applyProctoringViolation,
  averageSkillScores,
  computeListeningDurationSeconds,
  countWords,
  createInitialProctoringState,
  estimateCefrBand,
  formatCountdown,
  getCefrBandFromScore,
  getWordTargetStatus,
  scaleToSeventyFive,
  scoreObjectiveItems,
  tokenizeArticleParagraph,
} from "./examLogic";

test("anti-cheating strict mode warns on 1st violation and auto-locks on 2nd", () => {
  const initial = createInitialProctoringState();
  const first = applyProctoringViolation(initial, 1000, "Switched tab");
  assert.equal(first.outcome, "warning");
  assert.equal(first.nextState.violations, 1);
  assert.equal(first.nextState.warningOpen, true);
  assert.equal(first.nextState.lockedReason, null);

  // Rapid duplicate event within 350ms debounce window is ignored
  const duplicate = applyProctoringViolation(first.nextState, 1150, "Window blur");
  assert.equal(duplicate.outcome, "ignored_debounce");
  assert.equal(duplicate.nextState.violations, 1);

  // Genuine second violation after debounce locks and submits exam
  const second = applyProctoringViolation(first.nextState, 2000, "Switched tab");
  assert.equal(second.outcome, "locked");
  assert.equal(second.nextState.violations, 2);
  assert.equal(second.nextState.warningOpen, false);
  assert.ok(second.nextState.lockedReason?.includes("2nd integrity violation"));
});

test("scoreObjectiveItems grades MCQ and case-insensitive gap-fill accurately", () => {
  const result = scoreObjectiveItems(
    [
      {
        id: "q1",
        number: 1,
        prompt: "Test?",
        options: [
          { key: "A", text: "One" },
          { key: "B", text: "Two" },
          { key: "C", text: "Three" },
          { key: "D", text: "Four" },
        ],
        correctKey: "C",
        explanation: "",
      },
    ],
    [
      {
        type: "gap",
        gapId: "g1",
        number: 2,
        acceptedAnswers: ["resilience", "adaptability"],
      },
    ],
    { q1: "c" },
    { g1: "  RESILIENCE " }
  );

  assert.equal(result.correctCount, 2);
  assert.equal(result.totalCount, 2);
  assert.equal(result.percentage, 100);
  assert.equal(result.scoreOutOf75, 75);
  assert.equal(result.estimatedBand, "C1");
});

test("official /75 bands: below 38, B1 38-50, B2 51-64, C1 65-75", () => {
  assert.equal(getCefrBandFromScore(0), "Below B1");
  assert.equal(getCefrBandFromScore(37), "Below B1");
  assert.equal(getCefrBandFromScore(38), "B1");
  assert.equal(getCefrBandFromScore(50), "B1");
  assert.equal(getCefrBandFromScore(51), "B2");
  assert.equal(getCefrBandFromScore(64), "B2");
  assert.equal(getCefrBandFromScore(65), "C1");
  assert.equal(getCefrBandFromScore(75), "C1");

  // 35-question paper scaling: 18/35 = 39 (B1), 24/35 = 51 (B2), 31/35 = 66 (C1)
  assert.equal(scaleToSeventyFive(18, 35), 39);
  assert.equal(scaleToSeventyFive(24, 35), 51);
  assert.equal(scaleToSeventyFive(31, 35), 66);
  assert.equal(estimateCefrBand(78), "B2");
  assert.equal(estimateCefrBand(90), "C1");
});

test("averageSkillScores combines the four skills out of 75", () => {
  const average = averageSkillScores([
    { module: "reading", scoreOutOf75: 60, band: "B2", updatedAt: 1 },
    { module: "listening", scoreOutOf75: 52, band: "B2", updatedAt: 1 },
    { module: "writing", scoreOutOf75: 48, band: "B1", updatedAt: 1 },
    { module: "speaking", scoreOutOf75: 44, band: "B1", updatedAt: 1 },
  ]);
  assert.equal(average.average, 51);
  assert.equal(average.band, "B2");
  assert.equal(average.completed, 4);
});

test("computeListeningDurationSeconds adds 2 minutes (120s) per play set", () => {
  assert.equal(computeListeningDurationSeconds(90), 300);
  assert.equal(computeListeningDurationSeconds(90, 1), 210);
  assert.equal(computeListeningDurationSeconds(74.2), 270);
  assert.equal(formatCountdown(210), "03:30");
  assert.equal(formatCountdown(3600), "60:00");
});

test("countWords and getWordTargetStatus match CEFR writing bounds", () => {
  assert.equal(countWords("   "), 0);
  assert.equal(countWords("Hello, this is a five-word test."), 6);
  assert.equal(getWordTargetStatus(0, 120, 150), "empty");
  assert.equal(getWordTargetStatus(80, 120, 150), "under");
  assert.equal(getWordTargetStatus(135, 120, 150), "on_target");
  assert.equal(getWordTargetStatus(165, 120, 150), "over");
});

test("tokenizeArticleParagraph separates clickable words from punctuation", () => {
  const tokens = tokenizeArticleParagraph("Urban ecosystems, though fragile, thrive.");
  const words = tokens.filter((t) => t.isWord).map((t) => t.cleanWord);
  assert.deepEqual(words, ["Urban", "ecosystems", "though", "fragile", "thrive"]);
});
