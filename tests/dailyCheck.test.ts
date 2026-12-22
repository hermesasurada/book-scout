import assert from "node:assert/strict";
import test from "node:test";
import { dueForRefresh, isDailyCheckStale } from "../lib/dailyCheck";

const now = new Date("2026-11-07T00:30:00Z");

test("a run within 26 hours is on time, even while today's run is in progress", () => {
  assert.equal(isDailyCheckStale("2026-11-05 23:05:00", now), false);
});

test("a run older than 26 hours is stale", () => {
  assert.equal(isDailyCheckStale("2026-11-05 22:00:00", now), true);
});

test("no check history is not stale", () => {
  assert.equal(isDailyCheckStale(null, now), false);
});

test("each full run refreshes the seventh with the oldest details", () => {
  const books = Array.from({ length: 15 }, (_, id) => ({ id, detailsAt: id === 9 ? null : `2026-12-${String(id + 1).padStart(2, "0")} 00:00:00` }));
  assert.deepEqual([...dueForRefresh(books)], [9, 0, 1]);
  assert.equal(dueForRefresh([]).size, 0);
});
