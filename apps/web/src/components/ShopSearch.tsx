"use client";

import { useMemo, useState } from "react";
import { recommend, fmtPercent, fmtPounds } from "@engine";
import type { CardResult, Label, Merchant, Tier } from "@engine";
import type { SiteData } from "@/lib/data";

const TIER_TITLES: Record<Tier, { title: string; note: string }> = {
  known: { title: "Every number known", note: "Ranked by what you get back." },
  partly_known: { title: "Partly known", note: "Something about these is unconfirmed, so they rank below fully known cards." },
  unknown: { title: "Can't calculate yet", note: "We're missing data for these cards at this shop." },
  not_accepted: { title: "Not accepted here", note: "" },
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(iso: string | null) {
  if (!iso) return "date unknown";
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function ShopSearch({ data }: { data: SiteData }) {
  const [query, setQuery] = useState("");
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [amountText, setAmountText] = useState("100");
  const [foreign, setForeign] = useState(false);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const starts = data.merchants.filter((m) => m.name?.toLowerCase().startsWith(q));
    const contains = data.merchants.filter((m) => !m.name?.toLowerCase().startsWith(q) && m.name?.toLowerCase().includes(q));
    return [...starts, ...contains].slice(0, 8);
  }, [query, data.merchants]);

  const amount = Number(amountText);
  const amountOk = Number.isFinite(amount) && amount > 0 && amount <= 1_000_000;

  const rec = useMemo(() => {
    if (!merchant || !amountOk) return null;
    return recommend(data.cards, { merchant, amount, foreignCurrency: foreign, today: todayIso() }, data);
  }, [merchant, amount, amountOk, foreign, data]);

  const groups = useMemo(() => {
    if (!rec) return [];
    const order: Tier[] = ["known", "partly_known", "unknown", "not_accepted"];
    return order.map((tier) => ({ tier, results: rec.results.filter((r) => r.tier === tier) })).filter((g) => g.results.length);
  }, [rec]);

  return (
    <div>
      {/* Shop picker */}
      <label htmlFor="shop" className="block text-sm font-medium text-slate-700">
        Where are you buying?
      </label>
      {merchant ? (
        <div className="mt-1 flex items-center justify-between rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5">
          <span>
            <span className="font-semibold">{merchant.name}</span>
            {merchant.group && <span className="text-slate-500"> · {merchant.group}</span>}
          </span>
          <button
            type="button"
            className="text-sm font-medium text-blue-700 underline"
            onClick={() => {
              setMerchant(null);
              setQuery("");
            }}
          >
            Change
          </button>
        </div>
      ) : (
        <div className="relative mt-1">
          <input
            id="shop"
            type="search"
            autoComplete="off"
            placeholder="Type a shop, e.g. Tesco"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && suggestions[0]) setMerchant(suggestions[0]);
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-200"
          />
          {query.trim() && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
              {suggestions.length === 0 && <li className="px-3 py-2.5 text-sm text-slate-500">No shops found. We cover {data.merchants.length} UK shops so far.</li>}
              {suggestions.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => setMerchant(m)} className="w-full px-3 py-2.5 text-left hover:bg-slate-50 focus:bg-slate-100 focus:outline-none">
                    <span className="font-medium">{m.name}</span>
                    {m.group && <span className="text-sm text-slate-500"> · {m.group}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Amount and currency */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="amount" className="block text-sm font-medium text-slate-700">
            Amount
          </label>
          <div className="mt-1 flex items-center rounded-lg border border-slate-300 px-3 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-200">
            <span className="text-slate-500">£</span>
            <input
              id="amount"
              inputMode="decimal"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value.replace(/[^0-9.]/g, ""))}
              className="w-full px-1 py-2.5 text-base outline-none"
            />
          </div>
          {!amountOk && <p className="mt-1 text-xs text-amber-700">Enter an amount above £0.</p>}
        </div>
        <fieldset>
          <legend className="block text-sm font-medium text-slate-700">Paying in a foreign currency?</legend>
          <div className="mt-1 grid grid-cols-2 overflow-hidden rounded-lg border border-slate-300">
            {[false, true].map((v) => (
              <button
                key={String(v)}
                type="button"
                aria-pressed={foreign === v}
                onClick={() => setForeign(v)}
                className={`py-2.5 text-sm font-medium ${foreign === v ? "bg-slate-900 text-white" : "bg-white text-slate-700"}`}
              >
                {v ? "Yes" : "No"}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {/* Results */}
      {!merchant && <p className="mt-8 text-slate-500">Pick a shop to see every card ranked, with the maths and sources.</p>}

      {rec && (
        <section className="mt-8" aria-live="polite">
          <p className="rounded-lg bg-blue-50 p-4 text-[15px] leading-relaxed text-blue-950">{rec.why}</p>

          {groups.map(({ tier, results }) => {
            const body = (
              <ol className="mt-3 space-y-3">
                {results.map((r) => (
                  <ResultCard key={r.card.id} r={r} rank={tier === "known" ? rec.results.indexOf(r) + 1 : null} />
                ))}
              </ol>
            );
            const heading = (
              <>
                {TIER_TITLES[tier].title} <span className="font-normal text-slate-500">({results.length})</span>
              </>
            );
            if (tier === "unknown" || tier === "not_accepted") {
              return (
                <details key={tier} className="mt-8">
                  <summary className="cursor-pointer text-lg font-semibold">{heading}</summary>
                  {TIER_TITLES[tier].note && <p className="mt-1 text-sm text-slate-500">{TIER_TITLES[tier].note}</p>}
                  {body}
                </details>
              );
            }
            return (
              <div key={tier} className="mt-8">
                <h2 className="text-lg font-semibold">{heading}</h2>
                <p className="mt-1 text-sm text-slate-500">{TIER_TITLES[tier].note}</p>
                {body}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

function ResultCard({ r, rank }: { r: CardResult; rank: number | null }) {
  return (
    <li className="rounded-xl border border-slate-200 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold leading-snug">
            {rank !== null && <span className="mr-1.5 text-slate-400">{rank}.</span>}
            {r.card.name}
          </p>
          <p className="text-sm text-slate-500">
            {r.card.issuer ?? "Issuer unknown"} · {r.card.network ?? "network unknown"}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className={`text-xl font-bold ${r.netPercent === null ? "text-slate-400" : r.netPercent < 0 ? "text-red-700" : "text-slate-900"}`}>
            {r.netPercent === null ? "unknown" : fmtPercent(r.netPercent)}
          </p>
          {r.netAmount !== null && <p className="text-sm text-slate-600">{fmtPounds(r.netAmount)}</p>}
        </div>
      </div>

      <ul className="mt-3 space-y-0.5 text-sm text-slate-700">
        {r.maths.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>

      {r.unknowns.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-sm text-amber-800">
          {r.unknowns.map((u) => (
            <li key={u}>Unknown: {u}</li>
          ))}
        </ul>
      )}

      {r.labels.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {r.labels.map((l) => (
            <Chip key={l.text} label={l} />
          ))}
        </div>
      )}

      <div className="mt-3 space-y-0.5 text-xs text-slate-500">
        {r.sources.length === 0 && <p className="text-amber-800">Source: missing</p>}
        {r.sources.map((s) => (
          <p key={`${s.url}-${s.title}`}>
            Source:{" "}
            {s.url ? (
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">
                {s.title}
              </a>
            ) : (
              <span>{s.title} (link missing)</span>
            )}{" "}
            · checked {formatDate(s.last_checked)}
          </p>
        ))}
      </div>
    </li>
  );
}

function Chip({ label }: { label: Label }) {
  const style =
    label.kind === "benefit"
      ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
      : label.kind === "warning"
        ? "bg-amber-50 text-amber-900 ring-amber-200"
        : "bg-slate-50 text-slate-700 ring-slate-200";
  return <span className={`rounded-full px-2.5 py-1 text-xs ring-1 ${style}`}>{label.text}</span>;
}
