export type CountRow = { label: string; count: number };
export type CountReport = { known: true; rows: CountRow[] } | { known: false };

export type SeriesPoint = { key: string; label: string; count: number };
export type SeriesReport = { known: true; grain: "day" | "week"; points: SeriesPoint[] } | { known: false };

export type StackedPoint = { key: string; label: string; first: number; second: number };
export type StackedReport = { known: true; grain: "day" | "week"; points: StackedPoint[] } | { known: false };

export type FunnelStep = { label: string; count: number };
export type FunnelReport = { known: true; steps: FunnelStep[] } | { known: false };

export const ANALYTICS_DAYS = [30, 90, 180, 365] as const;
export type AnalyticsDays = (typeof ANALYTICS_DAYS)[number];

export function isAnalyticsDays(value: unknown): value is AnalyticsDays {
  return value === 30 || value === 90 || value === 180 || value === 365;
}

export function analyticsRangeLabel(days: AnalyticsDays) {
  if (days === 30) return "30 days";
  if (days === 90) return "90 days";
  if (days === 180) return "6 months";
  return "1 year";
}

export type WebStats = {
  visitors: number | null;
  pageviews: number | null;
  sessions: number | null;
  bounceRate: number | null;
  avgSessionSeconds: number | null;
  newVisitors: number | null;
  returningVisitors: number | null;
  visitorsOverTime: SeriesReport;
  newReturningOverTime: StackedReport;
  devices: CountReport;
  sources: CountReport;
  pages: CountReport;
  ukAreas: CountReport;
  ukCities: CountReport;
  countries: CountReport;
};

export type ProductStats = {
  searches: number | null;
  recommendations: number | null;
  weeklyActiveUsers: number | null;
  walletAdds: number | null;
  pointsSaved: number | null;
  signedInPeople: number | null;
  guestBrowsers: number | null;
  searchesOverTime: SeriesReport;
  funnel: FunnelReport;
  currency: CountReport;
  signedInDevices: CountReport;
  searchesByDevice: CountReport;
  shops: CountReport;
  cards: CountReport;
};

export type SiteStats = {
  days: AnalyticsDays;
  started: string | null;
  web: WebStats;
  product: ProductStats;
  replayUrl: string | null;
  warning: string | null;
};

export type AnalyticsStatus = "not_connected" | "password_missing" | "ready";
