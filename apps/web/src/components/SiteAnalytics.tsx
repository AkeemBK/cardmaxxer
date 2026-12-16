"use client";

import { useEffect, useState } from "react";
import type { AnalyticsStatus, CountReport, SiteStats } from "@/lib/site-analytics-types";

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

function Report({ title, body, report }: { title: string; body: string; report: CountReport }) {
  return (
    <div className="mt-6">
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-stone-600">{body}</p>
      {!report.known && <p className="mt-3 text-sm text-stone-500">Not available yet.</p>}
      {report.known && report.rows.length === 0 && <p className="mt-3 text-sm text-stone-500">None in the last 30 days.</p>}
      {report.known && report.rows.length > 0 && <Bars rows={report.rows} />}
    </div>
  );
}

function Figure({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-2xl bg-paper px-4 py-3 ring-1 ring-stone-200">
      <p className="text-sm text-stone-600">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value === null ? "–" : value.toLocaleString("en-GB")}</p>
    </div>
  );
}

const PREVIEW_FIGURES = [
  "Visitors",
  "Page views",
  "Searches",
  "Recommendations shown",
  "Cards added to a wallet",
  "Points balances saved",
];

const PREVIEW_CHARTS = [
  { title: "Where visits came from", body: "The previous website, or Direct when the address was typed in." },
  { title: "Popular shops", body: "Shops people searched on the live site." },
  { title: "Card that came out top", body: "How often each card was the best overall card." },
  {
    title: "Parts of the UK",
    body: "England, Scotland, Wales, or Northern Ireland, when the connection gives one. This comes from the internet connection and can be wrong.",
  },
  { title: "Cities in the UK", body: "Shown only when the connection gives a city. A phone network or a VPN can make this wrong." },
  { title: "Countries", body: "Each country the visit came from, including the United Kingdom." },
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
      <ul className="mt-4 space-y-3" aria-hidden>
        {[72, 48, 28].map((width) => (
          <li key={width}>
            <div className="h-2.5 w-28 rounded-full bg-stone-100" />
            <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-stone-100">
              <div className="h-3 rounded-full bg-stone-200" style={{ width: `${width}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DashboardPreview() {
  return (
    <div className="mt-5">
      <p className="text-sm leading-relaxed text-stone-600">Last 30 days. The layout is ready. The figures fill in after PostHog is connected.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {PREVIEW_FIGURES.map((label) => (
          <PreviewFigure key={label} label={label} />
        ))}
      </div>
      {PREVIEW_CHARTS.map((chart) => (
        <PreviewChart key={chart.title} title={chart.title} body={chart.body} />
      ))}
    </div>
  );
}

export default function SiteAnalytics({ signedInEmail }: { signedInEmail: string }) {
  const [status, setStatus] = useState<AnalyticsStatus | "loading">("loading");
  const [stats, setStats] = useState<SiteStats | null>(null);
  const [error, setError] = useState("");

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

  useEffect(() => {
    if (status !== "ready" || !signedInEmail) return;
    let cancel = false;
    void fetch("/api/site-analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: signedInEmail }),
    })
      .then(async (response) => {
        const body = (await response.json()) as { status?: AnalyticsStatus; error?: string; stats?: SiteStats };
        if (cancel) return;
        if (body.status) setStatus(body.status);
        if (!response.ok || !body.stats) {
          setStats(null);
          setError(body.error || "The numbers could not be loaded.");
          return;
        }
        setStats(body.stats);
      })
      .catch(() => {
        if (!cancel) setError("The numbers could not be loaded. Try again.");
      });
    return () => {
      cancel = true;
    };
  }, [status, signedInEmail]);

  const countriesNeedIp =
    stats !== null &&
    stats.visitors !== null &&
    stats.visitors > 0 &&
    stats.countries.known &&
    stats.countries.rows.every((row) => row.label === "Unknown");

  return (
    <section className="mt-8 rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6" aria-labelledby="site-analytics-title">
      <h2 id="site-analytics-title" className="text-xl font-semibold tracking-tight">
        Site analytics
      </h2>
      <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
      <p className="mt-4 text-base leading-relaxed text-stone-600">
        These figures are for everyone who uses the live site and agrees to be counted. Counting starts once PostHog is connected.
      </p>

      {status === "loading" && <div className="mt-5 h-24 animate-pulse rounded-2xl bg-paper motion-reduce:animate-none" aria-hidden />}

      {status === "not_connected" && (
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
        </div>
      )}

      {status === "not_connected" && <DashboardPreview />}

      {status === "ready" && !stats && !error && (
        <div className="mt-5 h-24 animate-pulse rounded-2xl bg-paper motion-reduce:animate-none" aria-hidden />
      )}

      {status === "ready" && !stats && error && <p className="mt-4 text-sm font-medium text-amber-800">{error}</p>}

      {stats && (
        <div className="mt-5">
          <p className="text-sm leading-relaxed text-stone-600">
            Last 30 days.
            {stats.started ? ` Counting started on ${stats.started}.` : " Nothing has been recorded yet."} A visitor is one browser that agreed to be counted. The same person on two phones counts as two visitors. Numbers can be a few minutes behind.
          </p>
          {stats.warning && <p className="mt-3 text-sm font-medium text-amber-800">{stats.warning}</p>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Figure label="Visitors" value={stats.visitors} />
            <Figure label="Page views" value={stats.pageviews} />
            <Figure label="Searches" value={stats.searches} />
            <Figure label="Recommendations shown" value={stats.recommendations} />
            <Figure label="Cards added to a wallet" value={stats.walletAdds} />
            <Figure label="Points balances saved" value={stats.pointsSaved} />
          </div>
          <Report
            title="Where visits came from"
            body="The previous website, or Direct when the address was typed in."
            report={stats.sources}
          />
          <Report title="Popular shops" body="Shops people searched on the live site." report={stats.shops} />
          <Report title="Card that came out top" body="How often each card was the best overall card." report={stats.cards} />
          <Report
            title="Parts of the UK"
            body="England, Scotland, Wales, or Northern Ireland, when the connection gives one. This comes from the internet connection and can be wrong."
            report={stats.ukAreas}
          />
          <Report
            title="Cities in the UK"
            body="Shown only when the connection gives a city. A phone network or a VPN can make this wrong."
            report={stats.ukCities}
          />
          <Report
            title="Countries"
            body="Each country the visit came from, including the United Kingdom. Unknown means the connection did not give a country."
            report={stats.countries}
          />
          {countriesNeedIp && (
            <p className="mt-4 text-sm leading-relaxed text-stone-600">
              Visits are being counted, but every country is unknown. In PostHog, turn on IP data capture for this project. New visits after that can show a country and a part of the UK.
            </p>
          )}
          {error && <p className="mt-3 text-sm text-amber-800">{error}</p>}
        </div>
      )}
    </section>
  );
}
