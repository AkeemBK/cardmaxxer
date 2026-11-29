export type CountRow = { label: string; count: number };
export type CountReport = { known: true; rows: CountRow[] } | { known: false };

export type SiteStats = {
  days: 30;
  started: string | null;
  visitors: number | null;
  pageviews: number | null;
  searches: number | null;
  recommendations: number | null;
  walletAdds: number | null;
  pointsSaved: number | null;
  sources: CountReport;
  shops: CountReport;
  cards: CountReport;
  ukAreas: CountReport;
  ukCities: CountReport;
  countries: CountReport;
  warning: string | null;
};

export type AnalyticsStatus = "not_connected" | "password_missing" | "ready";
