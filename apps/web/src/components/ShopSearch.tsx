"use client";

import { useMemo, useState } from "react";
import { recommend, fmtPercent, fmtPounds } from "@engine";
import type { CardResult, Label, Merchant, Tier } from "@engine";
import type { SiteData } from "@/lib/data";
import { useWallet } from "@/lib/wallet";
import Wallet from "@/components/Wallet";

const TIER_TITLES: Record<Tier, { title: string; note: string }> = {
  known: { title: "Every number known", note: "Ranked by what you get back." },
  partly_known: { title: "Partly known", note: "Something about these is unconfirmed, so they rank below fully known cards." },
  points_only: { title: "Earns points, £ value unknown", note: "We don't have a £ value for these points, so they can't be ranked against cashback. Sorted by points per £1." },
  unknown: { title: "Can't calculate yet", note: "We're missing data for these cards at this shop." },
  not_accepted: { title: "Not accepted here", note: "" },
};

const NETWORK_COLOURS: Record<string, string> = {
  Visa: "from-blue-700 to-blue-900",
  Mastercard: "from-orange-500 to-red-700",
  "American Express": "from-sky-500 to-sky-800",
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
  const [scopeChoice, setScopeChoice] = useState<"mine" | "all" | null>(null);

  const validIds = useMemo(() => new Set(data.cards.map((c) => c.id)), [data.cards]);
  const wallet = useWallet(validIds);
  // "My cards" by default once the wallet has cards; the user can switch to "All cards".
  const scope = wallet.ids.length === 0 ? "all" : (scopeChoice ?? "mine");
  const cardsInScope = useMemo(
    () => (scope === "mine" ? data.cards.filter((c) => wallet.ids.includes(c.id)) : data.cards),
    [scope, data.cards, wallet.ids],
  );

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
    return recommend(cardsInScope, { merchant, amount, foreignCurrency: foreign, today: todayIso() }, data);
  }, [merchant, amount, amountOk, foreign, data, cardsInScope]);

  const why = useMemo(() => {
    if (!rec) return "";
    if (scope !== "mine") return rec.why;
    const n = cardsInScope.length;
    return `Out of your ${n} card${n === 1 ? "" : "s"}, ${rec.why.replace(/^We /, "we ")}`;
  }, [rec, scope, cardsInScope.length]);

  const byTier = useMemo(() => {
    const out = {} as Record<Tier, CardResult[]>;
    for (const t of Object.keys(TIER_TITLES) as Tier[]) out[t] = rec ? rec.results.filter((r) => r.tier === t) : [];
    return out;
  }, [rec]);

  const group = (tier: Tier, collapsible: boolean) => {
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
        {TIER_TITLES[tier].title} <span className="font-normal text-slate-500">({results.length})</span>
      </>
    );
    if (collapsible) {
      return (
        <details className="mt-8">
          <summary className="cursor-pointer text-lg font-semibold">{heading}</summary>
          {TIER_TITLES[tier].note && <p className="mt-1 text-sm text-slate-500">{TIER_TITLES[tier].note}</p>}
          {body}
        </details>
      );
    }
    return (
      <div className="mt-8 first:mt-0">
        <h2 className="text-lg font-semibold">{heading}</h2>
        <p className="mt-1 text-sm text-slate-500">{TIER_TITLES[tier].note}</p>
        {body}
      </div>
    );
  };

  return (
    <div>
      <div className="max-w-2xl">
      <Wallet cards={data.cards} ids={wallet.ids} toggle={wallet.toggle} />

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
      </div>

      {rec && (
        <section className="mt-8" aria-live="polite">
          {wallet.ids.length > 0 && (
            <div className="mb-4 inline-grid grid-cols-2 overflow-hidden rounded-lg border border-slate-300" role="group" aria-label="Which cards to compare">
              {(["mine", "all"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={scope === v}
                  onClick={() => setScopeChoice(v)}
                  className={`px-4 py-2 text-sm font-medium ${scope === v ? "bg-slate-900 text-white" : "bg-white text-slate-700"}`}
                >
                  {v === "mine" ? `My cards (${wallet.ids.length})` : `All cards (${data.cards.length})`}
                </button>
              ))}
            </div>
          )}
          <p className="max-w-2xl rounded-lg bg-blue-50 p-4 text-[15px] leading-relaxed text-blue-950">{why}</p>

          {/* £ results and points results side by side on wider screens, stacked on phones. */}
          <div className="mt-8 grid gap-8 md:grid-cols-2 md:gap-6">
            <div>
              {group("known", false)}
              {group("partly_known", false)}
              {!byTier.known.length && !byTier.partly_known.length && <p className="text-slate-500">No card has a £ value we can confirm here.</p>}
            </div>
            <div>
              {group("points_only", false)}
              {!byTier.points_only.length && (
                <div>
                  <h2 className="text-lg font-semibold">{TIER_TITLES.points_only.title}</h2>
                  <p className="mt-1 text-sm text-slate-500">None for this purchase.</p>
                </div>
              )}
            </div>
          </div>

          {group("unknown", true)}
          {group("not_accepted", true)}
        </section>
      )}
    </div>
  );
}

function ResultCard({ r, rank }: { r: CardResult; rank: number | null }) {
  return (
    <li className="rounded-xl border border-slate-200 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <CardPicture r={r} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">
            {rank !== null && <span className="mr-1.5 text-slate-400">{rank}.</span>}
            {r.card.name}
          </p>
          <p className="text-sm text-slate-500">
            {r.card.issuer ?? "Issuer unknown"}
            {r.card.network !== r.card.issuer && <> · {r.card.network ?? "network unknown"}</>}
          </p>
        </div>
        <div className="max-w-[38%] shrink-0 text-right">
          {r.points ? (
            <>
              <p className="text-xl font-bold text-slate-900">{r.points.amount.toLocaleString("en-GB")}</p>
              <p className="text-xs leading-snug text-slate-600">{r.points.name}</p>
              {r.feeAmount ? <p className="text-sm text-red-700">{fmtPounds(-r.feeAmount)} fees</p> : null}
            </>
          ) : (
            <>
              <p className={`text-xl font-bold ${r.netPercent === null ? "text-slate-400" : r.netPercent < 0 ? "text-red-700" : "text-slate-900"}`}>
                {r.netPercent === null ? "unknown" : fmtPercent(r.netPercent)}
              </p>
              {r.netAmount !== null && <p className="text-sm text-slate-600">{fmtPounds(r.netAmount)}</p>}
            </>
          )}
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

/** The card's picture, or a placeholder in the network's colours until a picture is added to the Sheet. */
function CardPicture({ r }: { r: CardResult }) {
  const url = r.card.image_url;
  if (url) {
    const src = /^https?:\/\//.test(url) ? url : `/cards/${url}`;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={`${r.card.name ?? "Card"} picture`} className="h-10 w-16 shrink-0 rounded-md object-cover ring-1 ring-slate-200" />
    );
  }
  const colours = NETWORK_COLOURS[r.card.network ?? ""] ?? "from-slate-500 to-slate-700";
  const issuer = (r.card.issuer ?? "?").replace(/\s*\(.*\)$/, "");
  return (
    <div aria-hidden className={`flex h-10 w-16 shrink-0 flex-col justify-between rounded-md bg-gradient-to-br p-1 text-white ${colours}`}>
      <span className="truncate text-[8px] font-semibold leading-none">{issuer}</span>
      <span className="self-end text-[7px] leading-none opacity-80">{r.card.network === "American Express" ? "AMEX" : (r.card.network ?? "").toUpperCase()}</span>
    </div>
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
