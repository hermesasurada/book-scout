import assert from "node:assert/strict";
import test from "node:test";
import { recentStockLabel } from "../lib/books";

test("recent stock is labelled by Korean calendar days for a week", () => {
  const now = new Date("2026-12-22T01:00:00Z"); // 10:00 KST
  assert.equal(recentStockLabel({ stockedAt: "2026-12-21 23:00:10" }, now), "오늘 입고"); // 08:00 KST the same day
  assert.equal(recentStockLabel({ stockedAt: "2026-12-20 23:00:10" }, now), "1일 전 입고");
  assert.equal(recentStockLabel({ stockedAt: "2026-12-14 23:00:10" }, now), "7일 전 입고");
  assert.equal(recentStockLabel({ stockedAt: "2026-12-13 23:00:10" }, now), "");
  assert.equal(recentStockLabel({ stockedAt: null }, now), "");
});
