import type { CollectionScoreMap, ModuleScore, ModuleScoreMap } from "../types/exam";

export const PASS_AVERAGE = 38;
export const SKILL_MODULES = ["reading", "listening", "writing", "speaking"] as const;

export function getCollectionScores(bucket: ModuleScoreMap | undefined): ModuleScore[] {
  if (!bucket) return [];
  return SKILL_MODULES.flatMap((module) => (bucket[module] ? [bucket[module]] : []));
}

export function getCompletedSkillCount(bucket: ModuleScoreMap | undefined): number {
  return getCollectionScores(bucket).length;
}

export function isCollectionComplete(bucket: ModuleScoreMap | undefined): boolean {
  return getCompletedSkillCount(bucket) === SKILL_MODULES.length;
}

export function getCollectionAverage(bucket: ModuleScoreMap | undefined): number {
  const scores = getCollectionScores(bucket);
  if (scores.length === 0) return 0;
  const total = scores.reduce((sum, score) => sum + score.scoreOutOf75, 0);
  return Math.round((total / scores.length) * 10) / 10;
}

export function isCollectionPassed(bucket: ModuleScoreMap | undefined): boolean {
  return isCollectionComplete(bucket) && getCollectionAverage(bucket) >= PASS_AVERAGE;
}

export function isCollectionUnlocked(
  collectionNumber: number,
  scoreBuckets: CollectionScoreMap
): boolean {
  if (collectionNumber <= 1) return true;
  const previousId = `collection-${String(collectionNumber - 1).padStart(3, "0")}`;
  return isCollectionPassed(scoreBuckets[previousId]);
}

export function getUnlockedCollectionIds(
  totalCollections: number,
  scoreBuckets: CollectionScoreMap
): string[] {
  return Array.from({ length: totalCollections }, (_, index) => index + 1)
    .filter((number) => isCollectionUnlocked(number, scoreBuckets))
    .map((number) => `collection-${String(number).padStart(3, "0")}`);
}

export function getFirstUnlockedCollectionId(
  totalCollections: number,
  scoreBuckets: CollectionScoreMap
): string {
  for (let number = 1; number <= totalCollections; number += 1) {
    if (isCollectionUnlocked(number, scoreBuckets)) {
      return `collection-${String(number).padStart(3, "0")}`;
    }
  }
  return "collection-001";
}

export function getHighestUnlockedCollectionNumber(
  totalCollections: number,
  scoreBuckets: CollectionScoreMap
): number {
  let highest = 1;
  for (let number = 2; number <= totalCollections; number += 1) {
    if (isCollectionUnlocked(number, scoreBuckets)) highest = number;
  }
  return highest;
}

export function getBestCompletedCollection(
  scoreBuckets: CollectionScoreMap
): { collectionId: string; average: number; bucket: ModuleScoreMap } | null {
  let best: { collectionId: string; average: number; bucket: ModuleScoreMap } | null = null;
  for (const [collectionId, bucket] of Object.entries(scoreBuckets)) {
    if (!isCollectionComplete(bucket)) continue;
    const average = getCollectionAverage(bucket);
    if (!best || average > best.average) {
      best = { collectionId, average, bucket };
    }
  }
  return best;
}
