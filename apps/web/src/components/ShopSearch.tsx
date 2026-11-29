"use client";

import { useEffect, useMemo, useState } from "react";
import { recommend, pickTiles, fmtPercent, fmtPounds } from "@engine";
import type { CardResult, Label, Merchant, Tier } from "@engine";
import type { SiteData } from "@/lib/data";
import { useWallet } from "@/lib/wallet";
import Wallet from "@/components/Wallet";
import ComparisonTiles, { SearchPrompt, TileSkeleton } from "@/components/ComparisonTiles";
import { CardArt, formatChecked } from "@/components/card-art";

const TIER_TITLES: Record<Tier, { title: string; note: string }> = {
  known: { title: "Every number known", note: "Ranked by what you get back." },
  partly_known: { title: "Partly known", note: "Something about these is unconfirmed, so they rank below fully known cards." },
  points_only: { title: "Earns points, £ value unknown", note: "We don't have a £ value for these points yet, so they can't be ranked against the list above. Sorted by points per £1." },
  unknown: { title: "Can't calculate yet", note: "We're missing data for these cards at this shop." },
  not_accepted: { title: "Not accepted here", note: "" },
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function SaveCards({ count, onOpen }: { count: number; onOpen: () => void }) {
  const saved = count > 0;
  const title = saved ? "Your cards are saved" : "Add your cards once";
  const body = saved
    ? `${count === 1 ? "1 card is" : `${count} cards are`} saved on this device. We use them to pick the best card you own.`
    : "Tick the cards you own. They stay on this device, so the next search already knows which cards to compare.";

  return (
    <section className="mx-auto mt-6 max-w-2xl overflow-hidden rounded-3xl bg-white shadow-[0_8px_30px_rgba(21,36,51,0.06)] ring-1 ring-stone-200" aria-labelledby="save-cards-title">
      <div className="flex flex-col gap-5 border-l-4 border-clay px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-6">
        <div className="max-w-md">
          <h2 id="save-cards-title" className="text-xl font-semibold tracking-tight text-stone-900">
            {title}
          </h2>
          <div className="mt-3 h-1 w-12 rounded-full bg-clay" aria-hidden />
          <p className="mt-3 text-base leading-relaxed text-stone-600">{body}</p>
        </div>
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay"
        >
          {saved ? "Edit your cards" : "Add your cards"}
        </button>
      </div>
    </section>
  );
}

export default function ShopSearch({ data }: { data: SiteData }) {
  const [query, setQuery] = useState("");
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [amountText, setAmountText] = useState("100");
  const [foreign, setForeign] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const validIds = useMemo(() => new Set(data.cards.map((c) => c.id)), [data.cards]);
  const wallet = useWallet(validIds);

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

  const tiles = useMemo(() => (rec ? pickTiles(rec.results, wallet.ids) : null), [rec, wallet.ids]);

  useEffect(() => {
    if (!pendingId) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(() => setPendingId(null), reduce ? 0 : 380);
    return () => window.clearTimeout(t);
  }, [pendingId]);

  function choose(m: Merchant) {
    setMerchant(m);
    setPendingId(m.id);
  }

  function openWallet() {
    setEditing(true);
    window.requestAnimationFrame(() => {
      document.getElementById("your-cards")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  const byTier = useMemo(() => {
    const out = {} as Record<Tier, CardResult[]>;
    for (const t of Object.keys(TIER_TITLES) as Tier[]) out[t] = rec ? rec.results.filter((r) => r.tier === t) : [];
    return out;
  }, [rec]);

  const loading = merchant !== null && (pendingId === merchant.id || !wallet.ready);

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="relative z-10 mx-auto -mt-16 max-w-2xl rounded-3xl bg-white p-5 shadow-[0_16px_40px_rgba(21,36,51,0.16)] ring-1 ring-stone-200 sm:p-6">
        <label htmlFor="shop" className="block text-sm font-medium text-stone-700">
          Select a retailer
        </label>
        {merchant ? (
          <div className="mt-2 flex items-center justify-between rounded-2xl bg-clay px-4 py-3.5 text-white">
            <span>
              <span className="font-medium">{merchant.name}</span>
              {merchant.group && <span className="text-white"> · {merchant.group}</span>}
            </span>
            <button
              type="button"
              className="text-sm font-medium text-white underline decoration-white/70 underline-offset-4"
              onClick={() => {
                setMerchant(null);
                setQuery("");
                setPendingId(null);
              }}
            >
              Change
            </button>
          </div>
        ) : (
          <div className="relative mt-2">
            <input
              id="shop"
              type="search"
              autoComplete="off"
              placeholder="Type a shop, e.g. Tesco"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && suggestions[0]) choose(suggestions[0]);
              }}
              className="w-full rounded-2xl border border-line bg-stone-50 px-4 py-3.5 text-base outline-none placeholder:text-stone-500 focus:border-stone-800 focus:bg-white focus:ring-4 focus:ring-stone-100"
            />
            {query.trim() && (
              <ul className="absolute z-10 mt-2 max-h-72 w-full overflow-auto rounded-2xl border border-line bg-white py-1 shadow-xl">
                {suggestions.length === 0 && <li className="px-4 py-3 text-sm text-stone-500">No shops found. We cover {data.merchants.length} UK shops so far.</li>}
                {suggestions.map((m) => (
                  <li key={m.id}>
                    <button type="button" onClick={() => choose(m)} className="w-full px-4 py-3 text-left hover:bg-stone-50 focus:bg-stone-100 focus:outline-none">
                      <span className="font-medium text-stone-900">{m.name}</span>
                      {m.group && <span className="text-sm text-stone-500"> · {m.group}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="amount" className="block text-sm font-medium text-stone-700">
              Amount
            </label>
            <div className="mt-2 flex items-center rounded-2xl border border-line bg-stone-50 px-4 focus-within:border-stone-800 focus-within:bg-white focus-within:ring-4 focus-within:ring-stone-100">
              <span className="text-stone-600">£</span>
              <input
                id="amount"
                inputMode="decimal"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value.replace(/[^0-9.]/g, ""))}
                className="w-full bg-transparent px-1 py-3.5 text-base outline-none"
              />
            </div>
            {!amountOk && <p className="mt-1 text-xs text-amber-700">Enter an amount above £0.</p>}
          </div>
          <fieldset>
            <legend className="block text-sm font-medium text-stone-700">Paying in a foreign currency?</legend>
            <div className="mt-2 grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 p-1">
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  aria-pressed={foreign === v}
                  onClick={() => setForeign(v)}
                  className={`rounded-xl py-3 text-sm font-medium ${foreign === v ? "bg-clay text-white shadow-sm" : "text-stone-600"}`}
                >
                  {v ? "Yes" : "No"}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="mt-5">
          {wallet.ready ? (
            <Wallet cards={data.cards} ids={wallet.ids} toggle={wallet.toggle} editing={editing} onEditingChange={setEditing} />
          ) : (
            <div className="mt-2 h-16 animate-pulse rounded-2xl bg-stone-100 motion-reduce:animate-none" aria-hidden />
          )}
        </div>
      </div>

      {wallet.ready && <SaveCards count={wallet.ids.length} onOpen={openWallet} />}

      <div className="mt-8">
        {!merchant && <SearchPrompt />}
        {merchant && !amountOk && <p className="text-sm text-amber-800">Enter an amount above £0 to see the comparison.</p>}
        {merchant && amountOk && loading && <TileSkeleton />}
        {merchant && amountOk && !loading && rec && tiles && (
          <>
            <p className="mb-5 max-w-3xl text-base leading-relaxed text-stone-700">{rec.why}</p>
            <ComparisonTiles tiles={tiles} onAddCards={openWallet} />
            <details className="mx-auto mt-10 max-w-2xl rounded-2xl bg-white px-4 py-3 ring-1 ring-stone-200">
              <summary className="cursor-pointer text-sm font-medium text-stone-800">See every card ({rec.results.length})</summary>
              <div className="mt-4">
                {group("known", false)}
                {group("partly_known", false)}
                {!byTier.known.length && !byTier.partly_known.length && <p className="mt-4 text-sm text-stone-500">No card has a £ value we can confirm here.</p>}
                {group("points_only", false)}
                {group("unknown", true)}
                {group("not_accepted", true)}
              </div>
            </details>
          </>
        )}
      </div>
    </div>
  );

  function group(tier: Tier, collapsible: boolean) {
    const results = byTier[tier];
    if (!results.length || !rec) return null;
    const body = (
      <ol className="mt-3 space-y-3">
        {results.map((r) => (
          <ResultCard key={r.card.id} r={r} rank={tier === "known" ? rec.results.indexOf(r) + 1 : null} />
        ))}
      </ol>
    );
    const heading = (
      <>
        {TIER_TITLES[tier].title} <span className="font-normal text-stone-500">({results.length})</span>
      </>
    );
    if (collapsible) {
      return (
        <details className="mt-6">
          <summary className="cursor-pointer text-base font-semibold">{heading}</summary>
          {TIER_TITLES[tier].note && <p className="mt-1 text-sm text-stone-500">{TIER_TITLES[tier].note}</p>}
          {body}
        </details>
      );
    }
    return (
      <div className="mt-6 first:mt-0">
        <h2 className="text-base font-semibold">{heading}</h2>
        <p className="mt-1 text-sm text-stone-500">{TIER_TITLES[tier].note}</p>
        {body}
      </div>
    );
  }
}

function ResultCard({ r, rank }: { r: CardResult; rank: number | null }) {
  return (
    <li className="rounded-2xl bg-white p-4 ring-1 ring-stone-200">
      <div className="flex items-start justify-between gap-3">
        <CardArt card={r.card} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">
            {rank !== null && <span className="mr-1.5 text-stone-500">{rank}.</span>}
            {r.card.name}
          </p>
          <p className="text-sm text-stone-500">
            {r.card.issuer ?? "Issuer unknown"}
            {r.card.network !== r.card.issuer && <> · {r.card.network ?? "network unknown"}</>}
          </p>
        </div>
        <div className="max-w-[38%] shrink-0 text-right">
          {r.points ? (
            <>
              <p className="text-xl font-semibold text-stone-900 tabular-nums">{r.points.amount.toLocaleString("en-GB")}</p>
              <p className="text-xs leading-snug text-stone-600">{r.points.name}</p>
              {r.feeAmount ? <p className="text-sm text-red-700">{fmtPounds(-r.feeAmount)} fees</p> : null}
            </>
          ) : (
            <>
              <p className={`text-xl font-semibold tabular-nums ${r.netPercent === null ? "text-stone-500" : r.netPercent < 0 ? "text-red-700" : "text-stone-900"}`}>
                {r.netPercent === null ? "unknown" : fmtPercent(r.netPercent)}
              </p>
              {r.netAmount !== null && <p className="text-sm text-stone-600 tabular-nums">{fmtPounds(r.netAmount)}</p>}
            </>
          )}
        </div>
      </div>
      <ul className="mt-3 space-y-0.5 text-sm text-stone-700">
        {r.maths.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      {r.labels.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {r.labels.map((l) => (
            <Chip key={l.text} label={l} />
          ))}
        </div>
      )}
      <div className="mt-3 space-y-0.5 text-xs text-stone-500">
        {r.sources.length === 0 && <p className="text-amber-800">Source: missing</p>}
        {r.sources.map((s) => (
          <p key={`${s.url}-${s.title}`}>
            Source:{" "}
            {s.url ? (
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-clay-ink underline">
                {s.title}
              </a>
            ) : (
              <span>{s.title} (link missing)</span>
            )}{" "}
            · checked {formatChecked(s.last_checked)}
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
        : "bg-stone-50 text-stone-700 ring-stone-200";
  return <span className={`rounded-full px-2.5 py-1 text-xs ring-1 ${style}`}>{label.text}</span>;
}
