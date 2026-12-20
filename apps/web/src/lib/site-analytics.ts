// Reads whole-site counts from PostHog. The secret key stays on the server.

import { adminPrivatePasswordReady, passwordMatches } from "@/lib/admin-analytics-password";
import {
  deviceLabel,
  fillCountSeries,
  fillStackedSeries,
  seriesGrain,
  type SeriesGrain,
} from "@/lib/site-analytics-series";
import {
  isAnalyticsDays,
  type AnalyticsDays,
  type AnalyticsStatus,
  type CountReport,
  type CountRow,
  type FunnelReport,
  type SeriesReport,
  type SiteStats,
  type StackedReport,
} from "@/lib/site-analytics-types";

export { passwordMatches };

export type { AnalyticsStatus, SiteStats };

const WEEK = "timestamp >= now() - INTERVAL 7 DAY";
const IDENTIFIED = "(toString(properties.$is_identified) IN ('true', '1') OR position(toString(distinct_id), '@') > 0)";
const DEVICE = `multiIf(properties.$device_type = 'Mobile', 'Phone', properties.$device_type = 'Desktop', 'Computer', properties.$device_type = 'Tablet', 'Tablet', properties.$device_type IS NULL OR properties.$device_type = '', 'Unknown', properties.$device_type)`;

export function readAnalyticsDays(value: unknown): AnalyticsDays {
  return isAnalyticsDays(value) ? value : 30;
}

function eventWindow(days: AnalyticsDays) {
  return `timestamp >= now() - INTERVAL ${days} DAY`;
}

function sessionWindow(days: AnalyticsDays) {
  return `$start_timestamp >= now() - INTERVAL ${days} DAY`;
}

function bucketSql(grain: SeriesGrain) {
  const local = "toTimeZone(timestamp, 'Europe/London')";
  return grain === "week" ? `toString(toStartOfWeek(${local}, 1))` : `toString(toDate(${local}))`;
}

export function analyticsStatus(): AnalyticsStatus {
  const key = process.env.POSTHOG_PERSONAL_API_KEY?.trim() ?? "";
  const project = process.env.POSTHOG_PROJECT_ID?.trim() ?? "";
  if (!key || !/^\d+$/.test(project)) return "not_connected";
  if (!adminPrivatePasswordReady()) return "password_missing";
  return "ready";
}

type QueryRows = { ok: true; rows: unknown[][] } | { ok: false; reason: "key" | "unavailable" };

function appHost() {
  const host = process.env.POSTHOG_APP_HOST?.trim() || "https://eu.posthog.com";
  if (host === "https://eu.posthog.com" || host === "https://us.posthog.com") return host;
  return "https://eu.posthog.com";
}

function projectId() {
  return process.env.POSTHOG_PROJECT_ID?.trim() ?? "";
}

async function hogql(sql: string, name: string): Promise<QueryRows> {
  const key = process.env.POSTHOG_PERSONAL_API_KEY?.trim() ?? "";
  const project = projectId();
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

function asNumber(value: unknown) {
  const amount = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(amount) || amount < 0) return null;
  return amount;
}

function cleanCount(value: unknown) {
  const amount = asNumber(value);
  if (amount === null) return null;
  return Math.floor(amount);
}

function cleanRate(value: unknown) {
  const amount = asNumber(value);
  if (amount === null) return null;
  return Math.round(amount * 10) / 10;
}

function cleanSeconds(value: unknown) {
  const amount = asNumber(value);
  if (amount === null) return null;
  return Math.round(amount);
}

function cleanLabel(value: unknown) {
  if (value == null || value === "") return "Unknown";
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).replace(/\s+/g, " ").trim().slice(0, 80);
  if (!text || text.includes("@")) return "Unknown";
  if (text === "$direct") return "Direct";
  return text;
}

function cleanBucket(value: unknown) {
  if (value == null || value === "") return null;
  const text = String(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  return text;
}

function asPairs(result: QueryRows, mapLabel: (label: string) => string = (label) => label): CountReport {
  if (!result.ok) return { known: false };
  const rows: CountRow[] = [];
  for (const row of result.rows) {
    const raw = cleanLabel(row[0]);
    const count = cleanCount(row[1]);
    if (raw === null || count === null || count === 0) continue;
    rows.push({ label: mapLabel(raw), count });
  }
  return { known: true, rows };
}

function asTotal(result: QueryRows, index: number) {
  if (!result.ok) return null;
  if (result.rows.length === 0) return 0;
  return cleanCount(result.rows[0]?.[index]) ?? 0;
}

function asRate(result: QueryRows, index: number) {
  if (!result.ok || result.rows.length === 0) return null;
  return cleanRate(result.rows[0]?.[index]);
}

function asSeconds(result: QueryRows, index: number) {
  if (!result.ok || result.rows.length === 0) return null;
  return cleanSeconds(result.rows[0]?.[index]);
}

function asStarted(result: QueryRows) {
  if (!result.ok || result.rows.length === 0) return null;
  const raw = result.rows[0]?.[0];
  if (raw == null || raw === "") return null;
  const date = new Date(String(raw));
  if (Number.isNaN(date.getTime()) || date.getUTCFullYear() < 2024) return null;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });
}

function asSeries(result: QueryRows, days: AnalyticsDays, grain: SeriesGrain): SeriesReport {
  if (!result.ok) return { known: false };
  const rows: { key: string; count: number }[] = [];
  for (const row of result.rows) {
    const key = cleanBucket(row[0]);
    const count = cleanCount(row[1]);
    if (key === null || count === null) continue;
    rows.push({ key, count });
  }
  return { known: true, grain, points: fillCountSeries(days, grain, rows) };
}

function asStacked(result: QueryRows, days: AnalyticsDays, grain: SeriesGrain): StackedReport {
  if (!result.ok) return { known: false };
  const rows: { key: string; first: number; second: number }[] = [];
  for (const row of result.rows) {
    const key = cleanBucket(row[0]);
    const first = cleanCount(row[1]);
    const second = cleanCount(row[2]);
    if (key === null || first === null || second === null) continue;
    rows.push({ key, first, second });
  }
  return { known: true, grain, points: fillStackedSeries(days, grain, rows) };
}

function asFunnel(result: QueryRows): FunnelReport {
  if (!result.ok) return { known: false };
  const landed = asTotal(result, 0);
  const searched = asTotal(result, 1);
  const sawCard = asTotal(result, 2);
  const addedWallet = asTotal(result, 3);
  if (landed === null || searched === null || sawCard === null || addedWallet === null) return { known: false };
  return {
    known: true,
    steps: [
      { label: "Landed on the site", count: landed },
      { label: "Searched a shop", count: searched },
      { label: "Saw a card", count: sawCard },
      { label: "Added a card to a wallet", count: addedWallet },
    ],
  };
}

function asDeviceMix(result: QueryRows): CountReport {
  if (!result.ok) return { known: false };
  const phoneOnly = asTotal(result, 0) ?? 0;
  const computerOnly = asTotal(result, 1) ?? 0;
  const both = asTotal(result, 2) ?? 0;
  const rows = [
    { label: "Phone only", count: phoneOnly },
    { label: "Computer only", count: computerOnly },
    { label: "Phone and computer", count: both },
  ].filter((row) => row.count > 0);
  return { known: true, rows };
}

const cache = new Map<AnalyticsDays, { at: number; stats: SiteStats }>();

export async function loadSiteStats(days: AnalyticsDays = 30): Promise<SiteStats> {
  const cached = cache.get(days);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.stats;

  const WINDOW = eventWindow(days);
  const grain = seriesGrain(days);
  const BUCKET = bucketSql(grain);
  const [
    totals,
    sessionsFromEvents,
    sessionQuality,
    usage,
    weekly,
    started,
    sources,
    pages,
    shops,
    cards,
    ukAreas,
    ukCities,
    countries,
    visitorsOverTime,
    searchesOverTime,
    newReturning,
    newReturningOverTime,
    devices,
    funnel,
    currency,
    people,
    signedInDevices,
    searchesByDevice,
  ] = await Promise.all([
    hogql(
      `SELECT count(DISTINCT distinct_id) AS visitors, count() AS views FROM events WHERE event = '$pageview' AND ${WINDOW}`,
      "cardmaxxer visitors",
    ),
    hogql(
      `SELECT count(DISTINCT properties.$session_id) AS sessions FROM events WHERE event = '$pageview' AND ${WINDOW}`,
      "cardmaxxer sessions",
    ),
    hogql(
      `SELECT count() AS sessions, round(avg($is_bounce) * 100, 1) AS bounce_rate, avg($session_duration) AS avg_seconds FROM sessions WHERE ${sessionWindow(days)}`,
      "cardmaxxer session quality",
    ),
    hogql(
      `SELECT countIf(event = 'search_performed') AS searches, countIf(event = 'card_recommended') AS recommendations, countIf(event = 'wallet_card_added') AS wallet_adds, countIf(event = 'points_saved') AS points_saved FROM events WHERE event IN ('search_performed', 'card_recommended', 'wallet_card_added', 'points_saved') AND ${WINDOW}`,
      "cardmaxxer usage",
    ),
    hogql(
      `SELECT count(DISTINCT distinct_id) AS weekly_active FROM events WHERE event = 'card_recommended' AND ${WEEK}`,
      "cardmaxxer weekly active",
    ),
    hogql(`SELECT min(timestamp) AS started FROM events WHERE event = '$pageview'`, "cardmaxxer counting started"),
    hogql(
      `SELECT multiIf(properties.$referring_domain IS NULL OR properties.$referring_domain = '' OR properties.$referring_domain = '$direct', 'Direct', properties.$referring_domain) AS source, count(DISTINCT distinct_id) AS visitors FROM events WHERE event = '$pageview' AND ${WINDOW} GROUP BY source ORDER BY visitors DESC LIMIT 12`,
      "cardmaxxer sources",
    ),
    hogql(
      `SELECT if(properties.$pathname IS NULL OR properties.$pathname = '', 'Unknown', properties.$pathname) AS path, count() AS views FROM events WHERE event = '$pageview' AND ${WINDOW} GROUP BY path ORDER BY views DESC LIMIT 12`,
      "cardmaxxer pages",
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
    hogql(
      `SELECT ${BUCKET} AS bucket, count(DISTINCT distinct_id) AS visitors FROM events WHERE event = '$pageview' AND ${WINDOW} GROUP BY bucket ORDER BY bucket`,
      "cardmaxxer visitors over time",
    ),
    hogql(
      `SELECT ${BUCKET} AS bucket, count() AS searches FROM events WHERE event = 'search_performed' AND ${WINDOW} GROUP BY bucket ORDER BY bucket`,
      "cardmaxxer searches over time",
    ),
    hogql(
      `SELECT countIf(first_seen >= now() - INTERVAL ${days} DAY) AS new_visitors, countIf(first_seen < now() - INTERVAL ${days} DAY) AS returning_visitors FROM (SELECT distinct_id, min(timestamp) AS first_seen FROM events WHERE event = '$pageview' GROUP BY distinct_id) WHERE distinct_id IN (SELECT distinct_id FROM events WHERE event = '$pageview' AND ${WINDOW})`,
      "cardmaxxer new and returning",
    ),
    hogql(
      `SELECT ${BUCKET} AS bucket, countDistinctIf(events.distinct_id, toDate(toTimeZone(firsts.first_seen, 'Europe/London')) = toDate(toTimeZone(events.timestamp, 'Europe/London'))) AS new_visitors, countDistinctIf(events.distinct_id, toDate(toTimeZone(firsts.first_seen, 'Europe/London')) < toDate(toTimeZone(events.timestamp, 'Europe/London'))) AS returning_visitors FROM events INNER JOIN (SELECT distinct_id, min(timestamp) AS first_seen FROM events WHERE event = '$pageview' GROUP BY distinct_id) AS firsts ON events.distinct_id = firsts.distinct_id WHERE events.event = '$pageview' AND events.timestamp >= now() - INTERVAL ${days} DAY GROUP BY bucket ORDER BY bucket`,
      "cardmaxxer new and returning over time",
    ),
    hogql(
      `SELECT ${DEVICE} AS device, count(DISTINCT distinct_id) AS visitors FROM events WHERE event = '$pageview' AND ${WINDOW} GROUP BY device ORDER BY visitors DESC`,
      "cardmaxxer devices",
    ),
    hogql(
      `SELECT countDistinctIf(distinct_id, event = '$pageview') AS landed, countDistinctIf(distinct_id, event = 'search_performed') AS searched, countDistinctIf(distinct_id, event = 'card_recommended') AS saw_card, countDistinctIf(distinct_id, event = 'wallet_card_added') AS added_wallet FROM events WHERE event IN ('$pageview', 'search_performed', 'card_recommended', 'wallet_card_added') AND ${WINDOW}`,
      "cardmaxxer funnel",
    ),
    hogql(
      `SELECT if(properties.foreign_currency = true OR properties.foreign_currency = 'true' OR properties.foreign_currency = 1, 'Foreign currency', 'UK pounds') AS kind, count() AS searches FROM events WHERE event = 'search_performed' AND ${WINDOW} GROUP BY kind ORDER BY searches DESC`,
      "cardmaxxer currency",
    ),
    hogql(
      `SELECT count(DISTINCT if(${IDENTIFIED}, if(person_id IS NULL, distinct_id, toString(person_id)), NULL)) AS signed_in_people, count(DISTINCT if(${IDENTIFIED}, NULL, distinct_id)) AS guest_browsers FROM events WHERE event = '$pageview' AND ${WINDOW}`,
      "cardmaxxer signed-in people",
    ),
    hogql(
      `SELECT countIf(phone = 1 AND computer = 0) AS phone_only, countIf(phone = 0 AND computer = 1) AS computer_only, countIf(phone = 1 AND computer = 1) AS both_devices FROM (SELECT person_key, max(if(device IN ('Phone', 'Tablet'), 1, 0)) AS phone, max(if(device = 'Computer', 1, 0)) AS computer FROM (SELECT if(person_id IS NULL, distinct_id, toString(person_id)) AS person_key, ${DEVICE} AS device FROM events WHERE event = '$pageview' AND ${WINDOW} AND ${IDENTIFIED}) GROUP BY person_key)`,
      "cardmaxxer signed-in devices",
    ),
    hogql(
      `SELECT ${DEVICE} AS device, count() AS searches FROM events WHERE event = 'search_performed' AND ${WINDOW} GROUP BY device ORDER BY searches DESC`,
      "cardmaxxer searches by device",
    ),
  ]);

  const results = [
    totals,
    sessionsFromEvents,
    sessionQuality,
    usage,
    weekly,
    started,
    sources,
    pages,
    shops,
    cards,
    ukAreas,
    ukCities,
    countries,
    visitorsOverTime,
    searchesOverTime,
    newReturning,
    newReturningOverTime,
    devices,
    funnel,
    currency,
    people,
    signedInDevices,
    searchesByDevice,
  ];
  const keyRefused = results.some((result) => !result.ok && result.reason === "key");
  const unavailable = results.some((result) => !result.ok && result.reason === "unavailable");
  const warning = keyRefused
    ? "PostHog refused the private key, so these figures are unknown."
    : unavailable
      ? "PostHog could not be reached, so any missing figure is unknown."
      : null;

  const sessionCount = sessionQuality.ok ? asTotal(sessionQuality, 0) : asTotal(sessionsFromEvents, 0);
  const bounceRate = sessionQuality.ok && (sessionCount ?? 0) > 0 ? asRate(sessionQuality, 1) : null;
  const avgSessionSeconds = sessionQuality.ok && (sessionCount ?? 0) > 0 ? asSeconds(sessionQuality, 2) : null;
  const project = projectId();

  const stats: SiteStats = {
    days,
    started: asStarted(started),
    web: {
      visitors: asTotal(totals, 0),
      pageviews: asTotal(totals, 1),
      sessions: sessionCount,
      bounceRate,
      avgSessionSeconds,
      newVisitors: asTotal(newReturning, 0),
      returningVisitors: asTotal(newReturning, 1),
      visitorsOverTime: asSeries(visitorsOverTime, days, grain),
      newReturningOverTime: asStacked(newReturningOverTime, days, grain),
      devices: asPairs(devices, deviceLabel),
      sources: asPairs(sources),
      pages: asPairs(pages),
      ukAreas: asPairs(ukAreas),
      ukCities: asPairs(ukCities),
      countries: asPairs(countries),
    },
    product: {
      searches: asTotal(usage, 0),
      recommendations: asTotal(usage, 1),
      weeklyActiveUsers: asTotal(weekly, 0),
      walletAdds: asTotal(usage, 2),
      pointsSaved: asTotal(usage, 3),
      signedInPeople: asTotal(people, 0),
      guestBrowsers: asTotal(people, 1),
      searchesOverTime: asSeries(searchesOverTime, days, grain),
      funnel: asFunnel(funnel),
      currency: asPairs(currency),
      signedInDevices: asDeviceMix(signedInDevices),
      searchesByDevice: asPairs(searchesByDevice, deviceLabel),
      shops: asPairs(shops),
      cards: asPairs(cards),
    },
    replayUrl: /^\d+$/.test(project) ? `${appHost()}/project/${project}/replay` : null,
    warning,
  };

  if (!warning) cache.set(days, { at: Date.now(), stats });
  return stats;
}
