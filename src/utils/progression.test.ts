import test from "node:test";
import assert from "node:assert/strict";
import type { CollectionScoreMap, ModuleScoreMap } from "../types/exam";
import {
  getCollectionAverage,
  getFirstUnlockedCollectionId,
  isCollectionPassed,
  isCollectionUnlocked,
} from "./progression.ts";

function bucket(score: number): ModuleScoreMap {
  return {
    reading: {
      module: "reading",
      scoreOutOf75: score,
      band: "B1",
      updatedAt: 1,
      collectionId: "collection-001",
    },
    listening: {
      module: "listening",
      scoreOutOf75: score,
      band: "B1",
      updatedAt: 1,
      collectionId: "collection-001",
    },
    writing: {
      module: "writing",
      scoreOutOf75: score,
      band: "B1",
      updatedAt: 1,
      collectionId: "collection-001",
    },
    speaking: {
      module: "speaking",
      scoreOutOf75: score,
      band: "B1",
      updatedAt: 1,
      collectionId: "collection-001",
    },
  };
}

test("collection 1 is always unlocked and collection 2 stays locked until collection 1 passes", () => {
  const empty: CollectionScoreMap = {};
  assert.equal(isCollectionUnlocked(1, empty), true);
  assert.equal(isCollectionUnlocked(2, empty), false);

  const belowB1: CollectionScoreMap = { "collection-001": bucket(37) };
  assert.equal(isCollectionPassed(belowB1["collection-001"]), false);
  assert.equal(isCollectionUnlocked(2, belowB1), false);

  const passed: CollectionScoreMap = { "collection-001": bucket(38) };
  assert.equal(getCollectionAverage(passed["collection-001"]), 38);
  assert.equal(isCollectionPassed(passed["collection-001"]), true);
  assert.equal(isCollectionUnlocked(2, passed), true);
  assert.equal(isCollectionUnlocked(3, passed), false);
  assert.equal(getFirstUnlockedCollectionId(100, passed), "collection-001");
});
