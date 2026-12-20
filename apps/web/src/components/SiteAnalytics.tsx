"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ANALYTICS_DAYS,
  analyticsRangeLabel,
  type AnalyticsDays,
  type AnalyticsStatus,
  type CountReport,
  type FunnelReport,
  type SeriesReport,
  type SiteStats,
  type StackedReport,
} from "@/lib/site-analytics-types";
import { ADMIN_PRIVATE_PASSWORD_KEY } from "@/lib/admin-private-session";

function subscribePassword() {
  return () => {};
}

function readSavedPassword() {
  try {
    return window.sessionStorage.getItem(ADMIN_PRIVATE_PASSWORD_KEY) ?? "";
  } catch {
    return "";
  }
}

function formatSeconds(value: number | null) {
  if (value === null) return "–";
  const minutes = Math.floor(value / 60);
  const seconds = value % 60;
  if (minutes === 0) return `${seconds} sec`;
  return `${minutes} min ${seconds} sec`;
}

function formatRate(value: number | null) {
  if (value === null) return "–";
  return `${value.toLocaleString("en-GB", { maximumFractionDigits: 1 })}%`;
}

function Bars({ rows }: { rows: { label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <ul className="mt-4 space-y-3">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 font-medium">{row.label}</span>
            <span className="shrink-0 tabular-nums text-stone-600">{row.count.toLocaleString("en-GB")}</span>
          </div>
          <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-stone-100" aria-hidden>
            <div className={`h-3 rounded-full bg-clay ${row.count > 0 ? "min-w-2" : ""}`} style={{ width: `${(row.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function axisLabels(labels: string[]) {
  if (labels.length <= 2) return labels;
  return [labels[0] ?? "", labels[Math.floor((labels.length - 1) / 2)] ?? "", labels.at(-1) ?? ""];
}

function LineChart({ report, unit }: { report: SeriesReport; unit: string }) {
  if (!report.known) return <p className="mt-3 text-sm text-stone-500">Not available yet.</p>;
  const points = report.points;
  const max = Math.max(1, ...points.map((point) => point.count));
  const width = 640;
  const height = 180;
  const left = 8;
  const right = 8;
  const top = 12;
  const bottom = 28;
  const innerWidth = width - left - right;
  const innerHeight = height - top - bottom;
  const coords = points.map((point, index) => {
    const x = left + (points.length === 1 ? innerWidth / 2 : (index / (points.length - 1)) * innerWidth);
    const y = top + innerHeight - (point.count / max) * innerHeight;
    return { ...point, x, y };
  });
  const line = coords.map((point) => `${point.x},${point.y}`).join(" ");
  const area = `${left},${top + innerHeight} ${line} ${left + innerWidth},${top + innerHeight}`;
  const labels = axisLabels(points.map((point) => point.label));

  return (
    <div className="mt-4">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full" role="img" aria-label={`${unit} over time`}>
        <polyline fill="none" stroke="#d4e0ec" strokeWidth="1" points={`${left},${top + innerHeight} ${left + innerWidth},${top + innerHeight}`} />
        <polygon fill="#155eef" fillOpacity="0.12" points={area} />
        <polyline fill="none" stroke="#155eef" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" points={line} />
      </svg>
      <div className="mt-1 flex justify-between text-xs text-stone-500">
        {labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <p className="sr-only">
        {points.map((point) => `${point.label}: ${point.count.toLocaleString("en-GB")} ${unit}`).join(". ")}
      </p>
    </div>
  );
}

function StackedChart({ report }: { report: StackedReport }) {
  if (!report.known) return <p className="mt-3 text-sm text-stone-500">Not available yet.</p>;
  const points = report.points;
  const max = Math.max(1, ...points.map((point) => point.first + point.second));
  return (
    <div className="mt-4">
      <div className="flex h-40 items-end gap-px" role="img" aria-label="New and returning visitors over time">
        {points.map((point) => {
          const total = point.first + point.second;
          const height = `${(total / max) * 100}%`;
          const returningShare = total === 0 ? 0 : (point.second / total) * 100;
          return (
            <div key={point.key} className="flex min-w-0 flex-1 flex-col justify-end" title={`${point.label}: ${point.first} new, ${point.second} returning`}>
              <div className="flex w-full flex-col justify-end overflow-hidden rounded-t-sm bg-stone-100" style={{ height }}>
                <div className="w-full bg-stone-400" style={{ height: `${returningShare}%` }} />
                <div className="w-full bg-clay" style={{ height: `${100 - returningShare}%` }} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-stone-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-clay" aria-hidden /> New
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-stone-400" aria-hidden /> Returning
        </span>
      </div>
      <div className="mt-1 flex justify-between text-xs text-stone-500">
        {axisLabels(points.map((point) => point.label)).map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
    </div>
  );
}

function Funnel({ report }: { report: FunnelReport }) {
  if (!report.known) return <p className="mt-3 text-sm text-stone-500">Not available yet.</p>;
  const max = Math.max(1, ...report.steps.map((step) => step.count));
  return (
    <ol className="mt-4 space-y-3">
      {report.steps.map((step, index) => {
        const previous = index === 0 ? null : report.steps[index - 1]?.count ?? 0;
        const share = previous && previous > 0 ? Math.round((step.count / previous) * 100) : null;
        return (
          <li key={step.label}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium">{step.label}</span>
              <span className="shrink-0 tabular-nums text-stone-600">
                {step.count.toLocaleString("en-GB")}
                {share !== null ? ` · ${share}% of the step before` : ""}
              </span>
            </div>
            <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-stone-100" aria-hidden>
              <div className={`h-3 rounded-full bg-clay ${step.count > 0 ? "min-w-2" : ""}`} style={{ width: `${(step.count / max) * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Report({ title, body, report, range }: { title: string; body: string; report: CountReport; range: string }) {
  return (
    <div className="mt-6">
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-stone-600">{body}</p>
      {!report.known && <p className="mt-3 text-sm text-stone-500">Not available yet.</p>}
      {report.known && report.rows.length === 0 && <p className="mt-3 text-sm text-stone-500">None in the last {range}.</p>}
      {report.known && report.rows.length > 0 && <Bars rows={report.rows} />}
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-paper px-4 py-3 ring-1 ring-stone-200">
      <p className="text-sm text-stone-600">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function countLabel(value: number | null) {
  return value === null ? "–" : value.toLocaleString("en-GB");
}

const WEB_PREVIEW = ["Visitors", "Page views", "Sessions", "Bounce rate", "Time on site", "New visitors", "Returning visitors"];
const PRODUCT_PREVIEW = [
  "Searches",
  "Recommendations shown",
  "Weekly active users",
  "Cards added to a wallet",
  "Points balances saved",
  "Signed-in people",
  "Guest browsers",
];

const WEB_CHARTS = [
  { title: "Visitors over time", body: "How many browsers visited on each day or week." },
  { title: "New and returning visitors", body: "New means this browser was first counted in this period. Returning means it had been counted before." },
  { title: "Phone or computer", body: "Which kind of device the visit came from." },
  { title: "Where visits came from", body: "The previous website, or Direct when the address was typed in." },
  { title: "Pages opened", body: "Which pages people opened on the live site." },
  {
    title: "Parts of the UK",
    body: "England, Scotland, Wales, or Northern Ireland, when the connection gives one. This comes from the internet connection and can be wrong.",
  },
  { title: "Cities in the UK", body: "Shown only when the connection gives a city. A phone network or a VPN can make this wrong." },
  { title: "Countries", body: "Each country the visit came from, including the United Kingdom." },
];

const PRODUCT_CHARTS = [
  { title: "Searches over time", body: "How many shop searches happened on each day or week." },
  { title: "From visit to wallet", body: "How many browsers landed, searched a shop, saw a card, then added a card to a wallet." },
  { title: "UK pounds or foreign currency", body: "Whether the search was marked as paying in a foreign currency." },
  { title: "Devices used by signed-in people", body: "A signed-in person who used a laptop and a phone counts once as a person, and here as phone and computer." },
  { title: "Searches by device", body: "Whether shop searches happened on a phone, a computer, or a tablet." },
  { title: "Popular shops", body: "Shops people searched on the live site." },
  { title: "Card that came out top", body: "How often each card was the best overall card." },
];

function PreviewFigure({ label }: { label: string }) {
  return (
    <div className="rounded-2xl bg-paper px-4 py-3 ring-1 ring-stone-200">
      <p className="text-sm text-stone-600">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-stone-300" aria-label="Waiting for PostHog">
        –
      </p>
    </div>
  );
}

function PreviewChart({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-6">
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-stone-600">{body}</p>
      <div className="mt-4 h-28 rounded-2xl bg-stone-50 ring-1 ring-stone-100" aria-hidden>
        <div className="flex h-full items-end gap-1 px-4 pb-4">
          {[40, 62, 48, 74, 56, 68, 44].map((height) => (
            <div key={height} className="flex-1 rounded-t-sm bg-stone-200" style={{ height: `${height}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

function DashboardPreview({ figures, charts }: { figures: string[]; charts: { title: string; body: string }[] }) {
  return (
    <div className="mt-5">
      <p className="text-sm leading-relaxed text-stone-600">The layout is ready. The figures fill in after PostHog is connected. You can then choose 30 days, 90 days, 6 months, or 1 year.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {figures.map((label) => (
          <PreviewFigure key={label} label={label} />
        ))}
      </div>
      {charts.map((chart) => (
        <PreviewChart key={chart.title} title={chart.title} body={chart.body} />
      ))}
    </div>
  );
}

function RangeButtons({
  days,
  busy,
  disabled,
  onChange,
}: {
  days: AnalyticsDays;
  busy: boolean;
  disabled: boolean;
  onChange: (days: AnalyticsDays) => void;
}) {
  return (
    <div className="mt-5">
      <p className="text-sm font-medium text-stone-700">Show figures for</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Date range">
        {ANALYTICS_DAYS.map((option) => {
          const selected = option === days;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              disabled={busy || disabled}
              onClick={() => onChange(option)}
              className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-medium ${
                selected ? "bg-clay text-white" : "bg-white text-stone-800 ring-1 ring-stone-300 hover:bg-stone-50"
              } disabled:opacity-60`}
            >
              {analyticsRangeLabel(option)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ConnectNotice({ status }: { status: AnalyticsStatus | "loading" }) {
  if (status !== "not_connected" && status !== "password_missing") return null;
  return (
    <div className="mt-5 rounded-2xl bg-paper p-4 ring-1 ring-stone-200">
      <h3 className="text-base font-semibold">Connect PostHog when you are ready</h3>
      <p className="mt-2 text-sm leading-relaxed text-stone-600">
        Sign up on the European Union page. Do not add a payment card. After the account exists, the keys go into Vercel and this dashboard fills in. No visits are counted before that.
      </p>
      <a
        href="https://eu.posthog.com/signup"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep"
      >
        Sign up to PostHog
      </a>
      {status === "password_missing" && (
        <p className="mt-3 text-sm font-medium text-amber-800">
          The private password is missing, or it is shorter than 12 characters, so the numbers stay hidden.
        </p>
      )}
    </div>
  );
}

export default function SiteAnalytics() {
  const [status, setStatus] = useState<AnalyticsStatus | "loading">("loading");
  const [password, setPassword] = useState("");
  const [stats, setStats] = useState<SiteStats | null>(null);
  const [days, setDays] = useState<AnalyticsDays>(30);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const savedPassword = useSyncExternalStore(subscribePassword, readSavedPassword, () => "");
  const triedPassword = useRef("");

  useEffect(() => {
    let cancel = false;
    fetch("/api/site-analytics")
      .then((response) => response.json())
      .then((body: { status?: AnalyticsStatus }) => {
        if (!cancel) setStatus(body.status ?? "not_connected");
      })
      .catch(() => {
        if (!cancel) setStatus("not_connected");
      });
    return () => {
      cancel = true;
    };
  }, []);

  async function load(nextPassword: string, remember: boolean, nextDays: AnalyticsDays = days, keepStatsOnError = false) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/site-analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: nextPassword, days: nextDays }),
      });
      const body = (await response.json()) as { status?: AnalyticsStatus; error?: string; stats?: SiteStats };
      if (body.status) setStatus(body.status);
      if (!response.ok || !body.stats) {
        if (!keepStatsOnError) {
          if (remember) window.sessionStorage.removeItem(ADMIN_PRIVATE_PASSWORD_KEY);
          setStats(null);
        }
        setError(body.error || "The numbers could not be loaded.");
        return false;
      }
      if (remember) window.sessionStorage.setItem(ADMIN_PRIVATE_PASSWORD_KEY, nextPassword);
      setDays(body.stats.days);
      setStats(body.stats);
      return true;
    } catch {
      if (!keepStatsOnError) setStats(null);
      setError("The numbers could not be loaded. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (status !== "ready" || !savedPassword || triedPassword.current === savedPassword) return;
    triedPassword.current = savedPassword;
    let cancel = false;
    void fetch("/api/site-analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: savedPassword, days: 30 }),
    })
      .then(async (response) => {
        const body = (await response.json()) as { status?: AnalyticsStatus; error?: string; stats?: SiteStats };
        if (cancel) return;
        if (body.status) setStatus(body.status);
        if (!response.ok || !body.stats) {
          window.sessionStorage.removeItem(ADMIN_PRIVATE_PASSWORD_KEY);
          setStats(null);
          setError(body.error || "The numbers could not be loaded.");
          return;
        }
        setDays(body.stats.days);
        setStats(body.stats);
      })
      .catch(() => {
        if (!cancel) setError("The numbers could not be loaded. Try again.");
      });
    return () => {
      cancel = true;
    };
  }, [status, savedPassword]);

  const countriesNeedIp =
    stats !== null &&
    stats.web.visitors !== null &&
    stats.web.visitors > 0 &&
    stats.web.countries.known &&
    stats.web.countries.rows.every((row) => row.label === "Unknown");

  const waitingForPassword = status === "ready" && !stats && (!savedPassword || error);
  const loadingSaved = status === "ready" && !stats && savedPassword && !error;
  const range = analyticsRangeLabel(stats?.days ?? days);

  async function changeRange(nextDays: AnalyticsDays) {
    if (nextDays === days || busy) return;
    const previous = days;
    setDays(nextDays);
    const nextPassword = savedPassword || password;
    if (!nextPassword) return;
    const ok = await load(nextPassword, Boolean(savedPassword), nextDays, true);
    if (!ok) setDays(previous);
  }

  return (
    <>
      <section className="mt-8 rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6" aria-labelledby="analytics-unlock-title">
        <h2 id="analytics-unlock-title" className="text-xl font-semibold tracking-tight">
          Live site numbers
        </h2>
        <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
        <p className="mt-4 text-base leading-relaxed text-stone-600">
          These figures are for everyone who uses the live site and agrees to be counted. Counting starts once PostHog is connected. One private password opens both Web analytics and Product analytics.
        </p>

        {status === "loading" && <div className="mt-5 h-24 animate-pulse rounded-2xl bg-paper motion-reduce:animate-none" aria-hidden />}
        <ConnectNotice status={status} />
        {loadingSaved && <div className="mt-5 h-24 animate-pulse rounded-2xl bg-paper motion-reduce:animate-none" aria-hidden />}

        {waitingForPassword && (
          <form
            className="mt-5"
            onSubmit={(event) => {
              event.preventDefault();
              void load(password, true);
            }}
          >
            <label htmlFor="site-analytics-password" className="block text-sm font-medium text-stone-700">
              Private password
            </label>
            <input
              id="site-analytics-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 w-full rounded-2xl border border-line bg-stone-50 px-4 py-3 text-base outline-none focus:border-stone-800 focus:bg-white focus:ring-4 focus:ring-stone-100"
            />
            {error && <p className="mt-2 text-sm text-amber-800">{error}</p>}
            <button
              type="submit"
              disabled={busy || password.length === 0}
              className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep disabled:opacity-60"
            >
              {busy ? "Loading…" : "Show the numbers"}
            </button>
          </form>
        )}

        {status !== "loading" && (
          <RangeButtons
            days={days}
            busy={busy}
            disabled={!stats}
            onChange={(nextDays) => {
              void changeRange(nextDays);
            }}
          />
        )}
        {!stats && status !== "loading" && (
          <p className="mt-3 text-sm leading-relaxed text-stone-600">
            The date range buttons start working after PostHog is connected and the private password is entered. Weekly active users always uses the last 7 days. Click recordings stay available for 30 days.
          </p>
        )}

        {stats && (
          <p className="mt-4 text-sm leading-relaxed text-stone-600">
            Last {range}, except weekly active users, which uses the last 7 days.
            {stats.started ? ` Counting started on ${stats.started}.` : " Nothing has been recorded yet."} A visitor is one browser that agreed to be counted. A signed-in person who accepted cookies and used the same email on two devices counts as one person, and as two devices. Guest visits stay counted as browsers. Numbers can be a few minutes behind. Click recordings stay available for 30 days.
          </p>
        )}
        {stats?.warning && <p className="mt-3 text-sm font-medium text-amber-800">{stats.warning}</p>}
        {stats && error && <p className="mt-3 text-sm text-amber-800">{error}</p>}
      </section>

      <section className="mt-8 rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6" aria-labelledby="web-analytics-title">
        <h2 id="web-analytics-title" className="text-xl font-semibold tracking-tight">
          Web analytics
        </h2>
        <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
        <p className="mt-4 text-base leading-relaxed text-stone-600">
          How people arrive and move around the website: visits, pages, where they came from, and where they are. The same visit figures also appear in PostHog under Web analytics.
        </p>
        {(status === "not_connected" || status === "password_missing") && <DashboardPreview figures={WEB_PREVIEW} charts={WEB_CHARTS} />}
        {stats && (
          <div className="mt-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <Figure label="Visitors" value={countLabel(stats.web.visitors)} />
              <Figure label="Page views" value={countLabel(stats.web.pageviews)} />
              <Figure label="Sessions" value={countLabel(stats.web.sessions)} />
              <Figure label="Bounce rate" value={formatRate(stats.web.bounceRate)} />
              <Figure label="Time on site" value={formatSeconds(stats.web.avgSessionSeconds)} />
              <Figure label="New visitors" value={countLabel(stats.web.newVisitors)} />
              <Figure label="Returning visitors" value={countLabel(stats.web.returningVisitors)} />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-stone-600">
              A bounce is a short visit with one page and no other action. Time on site is the average visit length. Both stay unknown until PostHog has page-leave events. New and returning visitors count browsers.
            </p>
            <div className="mt-6">
              <h3 className="text-base font-semibold">Visitors over time</h3>
              <p className="mt-1 text-sm leading-relaxed text-stone-600">How many browsers visited on each day or week.</p>
              <LineChart report={stats.web.visitorsOverTime} unit="visitors" />
            </div>
            <div className="mt-6">
              <h3 className="text-base font-semibold">New and returning visitors</h3>
              <p className="mt-1 text-sm leading-relaxed text-stone-600">
                New means this browser was first counted in this period. Returning means it had been counted before, and came back.
              </p>
              <StackedChart report={stats.web.newReturningOverTime} />
            </div>
            <Report title="Phone or computer" body="Which kind of device the visit came from." report={stats.web.devices} range={range} />
            <Report title="Where visits came from" body="The previous website, or Direct when the address was typed in." report={stats.web.sources} range={range} />
            <Report title="Pages opened" body="Which pages people opened on the live site." report={stats.web.pages} range={range} />
            <Report
              title="Parts of the UK"
              body="England, Scotland, Wales, or Northern Ireland, when the connection gives one. This comes from the internet connection and can be wrong."
              report={stats.web.ukAreas}
              range={range}
            />
            <Report
              title="Cities in the UK"
              body="Shown only when the connection gives a city. A phone network or a VPN can make this wrong."
              report={stats.web.ukCities}
              range={range}
            />
            <Report
              title="Countries"
              body="Each country the visit came from, including the United Kingdom. Unknown means the connection did not give a country."
              report={stats.web.countries}
              range={range}
            />
            {countriesNeedIp && (
              <p className="mt-4 text-sm leading-relaxed text-stone-600">
                Visits are being counted, but every country is unknown. In PostHog, turn on IP data capture for this project. New visits after that can show a country and a part of the UK.
              </p>
            )}
          </div>
        )}
      </section>

      <section className="mt-8 rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6" aria-labelledby="product-analytics-title">
        <h2 id="product-analytics-title" className="text-xl font-semibold tracking-tight">
          Product analytics
        </h2>
        <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
        <p className="mt-4 text-base leading-relaxed text-stone-600">
          How people use Cardmaxxer itself: searches, the card that came out top, wallets, and points. Weekly active users are people who saw a card recommendation in the last 7 days. The same events also appear in PostHog under Product analytics.
        </p>
        {(status === "not_connected" || status === "password_missing") && <DashboardPreview figures={PRODUCT_PREVIEW} charts={PRODUCT_CHARTS} />}
        {stats && (
          <div className="mt-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <Figure label="Searches" value={countLabel(stats.product.searches)} />
              <Figure label="Recommendations shown" value={countLabel(stats.product.recommendations)} />
              <Figure label="Weekly active users" value={countLabel(stats.product.weeklyActiveUsers)} />
              <Figure label="Cards added to a wallet" value={countLabel(stats.product.walletAdds)} />
              <Figure label="Points balances saved" value={countLabel(stats.product.pointsSaved)} />
              <Figure label="Signed-in people" value={countLabel(stats.product.signedInPeople)} />
              <Figure label="Guest browsers" value={countLabel(stats.product.guestBrowsers)} />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-stone-600">
              A signed-in person is counted once if they accepted cookies and signed in with the same email on more than one device. Guest browsers are visits that were not signed in.
            </p>
            <div className="mt-6">
              <h3 className="text-base font-semibold">Searches over time</h3>
              <p className="mt-1 text-sm leading-relaxed text-stone-600">How many shop searches happened on each day or week.</p>
              <LineChart report={stats.product.searchesOverTime} unit="searches" />
            </div>
            <div className="mt-6">
              <h3 className="text-base font-semibold">From visit to wallet</h3>
              <p className="mt-1 text-sm leading-relaxed text-stone-600">
                How many browsers landed, searched a shop, saw a card, then added a card to a wallet.
              </p>
              <Funnel report={stats.product.funnel} />
            </div>
            <Report
              title="UK pounds or foreign currency"
              body="Whether the search was marked as paying in a foreign currency."
              report={stats.product.currency}
              range={range}
            />
            <Report
              title="Devices used by signed-in people"
              body="A signed-in person who used a laptop and a phone in this period counts once as a person, and here as phone and computer."
              report={stats.product.signedInDevices}
              range={range}
            />
            <Report
              title="Searches by device"
              body="Whether shop searches happened on a phone, a computer, or a tablet."
              report={stats.product.searchesByDevice}
              range={range}
            />
            <Report title="Popular shops" body="Shops people searched on the live site." report={stats.product.shops} range={range} />
            <Report title="Card that came out top" body="How often each card was the best overall card." report={stats.product.cards} range={range} />
            <div className="mt-6 rounded-2xl bg-paper p-4 ring-1 ring-stone-200">
              <h3 className="text-base font-semibold">Click recordings</h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                After someone clicks Accept, the live site can record clicks and scrolls. Typed text stays hidden. Recordings stay off on sign-in and admin. Watch them in PostHog. They are kept for 30 days on the free plan.
              </p>
              {stats.replayUrl && (
                <a
                  href={stats.replayUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep"
                >
                  Open recordings in PostHog
                </a>
              )}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
