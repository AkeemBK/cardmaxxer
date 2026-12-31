// Date buckets for admin charts. Counts stay in Europe/London, the same zone the founders use.

import type { AnalyticsDays, SeriesPoint, StackedPoint } from "./site-analytics-types.ts";

export type SeriesGrain = "day" | "week";

export function seriesGrain(days: AnalyticsDays): SeriesGrain {
  return days <= 90 ? "day" : "week";
}

export function londonDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function utcNoon(key: string) {
  return new Date(`${key}T12:00:00Z`);
}

function addDays(key: string, amount: number) {
  const next = utcNoon(key);
  next.setUTCDate(next.getUTCDate() + amount);
  return next.toISOString().slice(0, 10);
}

function weekdayMonday0(key: string) {
  const day = utcNoon(key).getUTCDay();
  return day === 0 ? 6 : day - 1;
}

export function startOfLondonWeek(key: string) {
  return addDays(key, -weekdayMonday0(key));
}

export function bucketLabel(key: string, grain: SeriesGrain) {
  const date = utcNoon(key);
  const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return grain === "week" ? `Week of ${day}` : day;
}

export function bucketKeys(days: AnalyticsDays, grain: SeriesGrain, now = new Date()) {
  const end = londonDateKey(now);
  const start = addDays(end, -(days - 1));
  const keys: string[] = [];
  if (grain === "day") {
    for (let key = start; key <= end; key = addDays(key, 1)) keys.push(key);
    return keys;
  }
  for (let key = startOfLondonWeek(start); key <= end; key = addDays(key, 7)) keys.push(key);
  return keys;
}

export function fillCountSeries(
  days: AnalyticsDays,
  grain: SeriesGrain,
  rows: { key: string; count: number }[],
  now = new Date(),
): SeriesPoint[] {
  const counts = new Map(rows.map((row) => [row.key, row.count]));
  return bucketKeys(days, grain, now).map((key) => ({
    key,
    label: bucketLabel(key, grain),
    count: counts.get(key) ?? 0,
  }));
}

export function fillStackedSeries(
  days: AnalyticsDays,
  grain: SeriesGrain,
  rows: { key: string; first: number; second: number }[],
  now = new Date(),
): StackedPoint[] {
  const counts = new Map(rows.map((row) => [row.key, row]));
  return bucketKeys(days, grain, now).map((key) => {
    const row = counts.get(key);
    return {
      key,
      label: bucketLabel(key, grain),
      first: row?.first ?? 0,
      second: row?.second ?? 0,
    };
  });
}

export function deviceLabel(value: string) {
  if (value === "Mobile" || value === "Phone") return "Phone";
  if (value === "Desktop" || value === "Computer") return "Computer";
  if (value === "Tablet") return "Tablet";
  if (!value || value === "Unknown") return "Unknown";
  return value;
}
