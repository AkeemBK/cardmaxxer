import assert from "node:assert/strict";
import { test } from "node:test";
import { bucketKeys, deviceLabel, fillCountSeries, seriesGrain, startOfLondonWeek } from "./site-analytics-series.ts";

test("30 and 90 days use daily points, longer ranges use weeks", () => {
  assert.equal(seriesGrain(30), "day");
  assert.equal(seriesGrain(90), "day");
  assert.equal(seriesGrain(180), "week");
  assert.equal(seriesGrain(365), "week");
});

test("a missing day is filled with zero so the line does not skip", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  const points = fillCountSeries(30, "day", [{ key: "2026-12-20", count: 4 }], now);
  assert.equal(points.length, 30);
  assert.equal(points[0]?.key, "2026-11-21");
  assert.equal(points[0]?.count, 0);
  assert.equal(points.at(-1)?.count, 4);
});

test("weeks start on Monday in London", () => {
  assert.equal(startOfLondonWeek("2026-12-20"), "2026-12-14");
  const keys = bucketKeys(180, "week", new Date("2026-12-20T12:00:00Z"));
  assert.equal(keys[0], "2026-06-22");
  assert.equal(keys.at(-1), "2026-12-14");
});

test("device names are shown as phone or computer", () => {
  assert.equal(deviceLabel("Mobile"), "Phone");
  assert.equal(deviceLabel("Desktop"), "Computer");
  assert.equal(deviceLabel("Tablet"), "Tablet");
});
