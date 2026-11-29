// Reads whole-site counts from PostHog. The secret key stays on the server.

import { timingSafeEqual } from "crypto";
import type { AnalyticsStatus, CountReport, CountRow, SiteStats } from "@/lib/site-analytics-types";

export type { AnalyticsStatus, SiteStats };

const WINDOW = "timestamp >= now() - INTERVAL 30 DAY";

export function analyticsStatus(): AnalyticsStatus {
  const key = process.env.POSTHOG_PERSONAL_API_KEY?.trim() ?? "";
  const project = process.env.POSTHOG_PROJECT_ID?.trim() ?? "";
  const password = process.env.ADMIN_ANALYTICS_PASSWORD ?? "";
  if (!key || !/^\d+$/.test(project)) return "not_connected";
  if (password.trim().length < 12) return "password_missing";
  return "ready";
}

export function passwordMatches(given: string) {
  const expected = process.env.ADMIN_ANALYTICS_PASSWORD ?? "";
  if (expected.trim().length < 12) return false;
  const left = Buffer.from(given);
  const right = Buffer.from(expected);
  if (left.length !== right.length) {
    timingSafeEqual(right, right);
    return false;
  }
  return timingSafeEqual(left, right);
}

type QueryRows = { ok: true; rows: unknown[][] } | { ok: false; reason: "key" | "unavailable" };

function appHost() {
  const host = process.env.POSTHOG_APP_HOST?.trim() || "https://eu.posthog.com";
  if (host === "https://eu.posthog.com" || host === "https://us.posthog.com") return host;
  return "https://eu.posthog.com";
}

async function hogql(sql: string, name: string): Promise<QueryRows> {
  const key = process.env.POSTHOG_PERSONAL_API_KEY?.trim() ?? "";
  const project = process.env.POSTHOG_PROJECT_ID?.trim() ?? "";
  try {
    const response = await fetch(`${appHost()}/api/projects/${project}/query/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        query: { kind: "HogQLQuery", query: sql },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    if (response.status === 401 || response.status === 403) return { ok: false, reason: "key" };
    if (!response.ok) return { ok: false, reason: "unavailable" };
    const body = (await response.json()) as { error?: unknown; results?: unknown };
    if (body.error || !Array.isArray(body.results)) return { ok: false, reason: "unavailable" };
    const rows = body.results.map((row) => {
      if (Array.isArray(row)) return row;
      if (row && typeof row === "object") return Object.values(row as Record<string, unknown>);
      return [];
    });
    return { ok: true, rows };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

function cleanCount(value: unknown) {
  const amount = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(amount) || amount < 0) return null;
  return Math.floor(amount);
}

function cleanLabel(value: unknown) {
  if (value == null || value === "") return "Unknown";
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).replace(/\s+/g, " ").trim().slice(0, 80);
  if (!text || text.includes("@")) return "Unknown";
  if (text === "$direct") return "Direct";
  return text;
}

function asPairs(result: QueryRows): CountReport {
  if (!result.ok) return { known: false };
  const rows: CountRow[] = [];
  for (const row of result.rows) {
    const label = cleanLabel(row[0]);
    const count = cleanCount(row[1]);
    if (label === null || count === null || count === 0) continue;
    rows.push({ label, count });
  }
  return { known: true, rows };
}

function asTotal(result: QueryRows, index: number) {
  if (!result.ok) return null;
  if (result.rows.length === 0) return 0;
  return cleanCount(result.rows[0]?.[index]) ?? 0;
}

function asStarted(result: QueryRows) {
  if (!result.ok || result.rows.length === 0) return null;
  const raw = result.rows[0]?.[0];
  if (raw == null || raw === "") return null;
  const date = new Date(String(raw));
  if (Number.isNaN(date.getTime()) || date.getUTCFullYear() < 2024) return null;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });
}

let cache: { at: number; stats: SiteStats } | null = null;

export async function loadSiteStats(): Promise<SiteStats> {
  if (cache && Date.now() - cache.at < 5 * 60 * 1000) return cache.stats;

  const [totals, usage, started, sources, shops, cards, ukAreas, ukCities, countries] = await Promise.all([
    hogql(
      `SELECT count(DISTINCT distinct_id) AS visitors, count() AS views FROM events WHERE event = '$pageview' AND ${WINDOW}`,
      "cardmaxxer visitors",
    ),
    hogql(
      `SELECT countIf(event = 'search_performed') AS searches, countIf(event = 'card_recommended') AS recommendations, countIf(event = 'wallet_card_added') AS wallet_adds, countIf(event = 'points_saved') AS points_saved FROM events WHERE event IN ('search_performed', 'card_recommended', 'wallet_card_added', 'points_saved') AND ${WINDOW}`,
      "cardmaxxer usage",
    ),
    hogql(`SELECT min(timestamp) AS started FROM events WHERE event = '$pageview'`, "cardmaxxer counting started"),
    hogql(
      `SELECT multiIf(properties.$referring_domain IS NULL OR properties.$referring_domain = '' OR properties.$referring_domain = '$direct', 'Direct', properties.$referring_domain) AS source, count(DISTINCT distinct_id) AS visitors FROM events WHERE event = '$pageview' AND ${WINDOW} GROUP BY source ORDER BY visitors DESC LIMIT 12`,
      "cardmaxxer sources",
    ),
    hogql(
      `SELECT if(properties.merchant_name IS NULL OR properties.merchant_name = '', 'Unknown', properties.merchant_name) AS shop, count() AS searches FROM events WHERE event = 'search_performed' AND ${WINDOW} GROUP BY shop ORDER BY searches DESC LIMIT 12`,
      "cardmaxxer shops",
    ),
    hogql(
      `SELECT if(properties.card_name IS NULL OR properties.card_name = '', 'Unknown', properties.card_name) AS card, count() AS shown FROM events WHERE event = 'card_recommended' AND ${WINDOW} GROUP BY card ORDER BY shown DESC LIMIT 12`,
      "cardmaxxer cards",
    ),
    hogql(
      `SELECT if(properties.$geoip_subdivision_1_name IS NULL OR properties.$geoip_subdivision_1_name = '', 'Unknown', properties.$geoip_subdivision_1_name) AS area, count(DISTINCT distinct_id) AS visitors FROM events WHERE event = '$pageview' AND properties.$geoip_country_code = 'GB' AND ${WINDOW} GROUP BY area ORDER BY visitors DESC LIMIT 20`,
      "cardmaxxer uk areas",
    ),
    hogql(
      `SELECT if(properties.$geoip_city_name IS NULL OR properties.$geoip_city_name = '', 'Unknown', properties.$geoip_city_name) AS city, count(DISTINCT distinct_id) AS visitors FROM events WHERE event = '$pageview' AND properties.$geoip_country_code = 'GB' AND ${WINDOW} GROUP BY city ORDER BY visitors DESC LIMIT 12`,
      "cardmaxxer uk cities",
    ),
    hogql(
      `SELECT if(properties.$geoip_country_name IS NULL OR properties.$geoip_country_name = '', 'Unknown', properties.$geoip_country_name) AS country, count(DISTINCT distinct_id) AS visitors FROM events WHERE event = '$pageview' AND ${WINDOW} GROUP BY country ORDER BY visitors DESC LIMIT 30`,
      "cardmaxxer countries",
    ),
  ]);

  const results = [totals, usage, started, sources, shops, cards, ukAreas, ukCities, countries];
  const keyRefused = results.some((result) => !result.ok && result.reason === "key");
  const unavailable = results.some((result) => !result.ok && result.reason === "unavailable");
  const warning = keyRefused
    ? "PostHog refused the private key, so these figures are unknown."
    : unavailable
      ? "PostHog could not be reached, so any missing figure is unknown."
      : null;

  const stats: SiteStats = {
    days: 30,
    started: asStarted(started),
    visitors: asTotal(totals, 0),
    pageviews: asTotal(totals, 1),
    searches: asTotal(usage, 0),
    recommendations: asTotal(usage, 1),
    walletAdds: asTotal(usage, 2),
    pointsSaved: asTotal(usage, 3),
    sources: asPairs(sources),
    shops: asPairs(shops),
    cards: asPairs(cards),
    ukAreas: asPairs(ukAreas),
    ukCities: asPairs(ukCities),
    countries: asPairs(countries),
    warning,
  };

  if (!warning) cache = { at: Date.now(), stats };
  return stats;
}
