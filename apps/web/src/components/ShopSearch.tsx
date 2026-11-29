"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { recommend, pickTiles } from "@engine";
import type { Merchant } from "@engine";
import type { SiteData } from "@/lib/data";
import { useAccount } from "@/lib/account";
import { mergeCards, useCardEdits } from "@/lib/card-edits";
import { usePointValues } from "@/lib/point-values";
import { usePoints } from "@/lib/points";
import { captureRecommendation, captureSearch } from "@/lib/analytics";
import { useWallet } from "@/lib/wallet";
import ComparisonTiles, { SearchPrompt, TileSkeleton } from "@/components/ComparisonTiles";

function SaveCards({ count, loggedIn, onOpen }: { count: number; loggedIn: boolean; onOpen: () => void }) {
  const saved = loggedIn && count > 0;
  const title = saved ? "Your cards are saved" : "Add your cards once";
  const body = saved
    ? `${count === 1 ? "1 card is" : `${count} cards are`} saved on this device. We use them to pick the best card you own.`
    : loggedIn
      ? "Tick the cards you own. They stay on this device, so the next search already knows which cards to compare."
      : "Sign up or log in first. Then tick the cards you own. They stay on this device.";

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

function subscribeToday() {
  return () => {};
}

function todayOnClient() {
  return new Date().toISOString().slice(0, 10);
}

function parseAmount(text: string): { ok: true; amount: number; assumed: boolean } | { ok: false; message: string } {
  const trimmed = text.trim();
  if (!trimmed) return { ok: true, amount: 100, assumed: true };
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { ok: false, message: "Enter an amount from £0.01 to £100,000, with up to two decimal places." };
  }
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount < 0.01 || amount > 100_000) {
    return { ok: false, message: "Enter an amount from £0.01 to £100,000, with up to two decimal places." };
  }
  return { ok: true, amount, assumed: false };
}

export default function ShopSearch({ data }: { data: SiteData }) {
  const params = useSearchParams();
  const startingShop = data.merchants.find((item) => item.id === params.get("shop")) ?? null;
  const [query, setQuery] = useState(startingShop?.name ?? "");
  const [merchant, setMerchant] = useState<Merchant | null>(startingShop);
  const [amountText, setAmountText] = useState(params.get("amount") ?? "100");
  const [foreign, setForeign] = useState(params.get("fx") === "1");
  const today = useSyncExternalStore(subscribeToday, todayOnClient, () => null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const router = useRouter();

  const account = useAccount();
  const edits = useCardEdits();
  const cards = useMemo(() => mergeCards(data.cards, edits.drafts), [data.cards, edits.drafts]);
  const validIds = useMemo(() => new Set(cards.map((card) => card.id)), [cards]);
  const wallet = useWallet(validIds, account.email);
  const points = usePoints(account.email);
  const pointValues = usePointValues(account.email);
  const ready = account.ready && wallet.ready && edits.ready && points.ready && pointValues.ready;
  const searchableCards = useMemo(
    () => cards.filter((card) => !edits.disabled.includes(card.id) && !edits.archived.includes(card.id)),
    [cards, edits.disabled, edits.archived],
  );

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const starts = data.merchants.filter((m) => m.name?.toLowerCase().startsWith(q));
    const contains = data.merchants.filter((m) => !m.name?.toLowerCase().startsWith(q) && m.name?.toLowerCase().includes(q));
    return [...starts, ...contains].slice(0, 8);
  }, [query, data.merchants]);

  const parsedAmount = parseAmount(amountText);
  const amount = parsedAmount.ok ? parsedAmount.amount : 0;
  const amountOk = parsedAmount.ok;
  const amountAssumed = parsedAmount.ok && parsedAmount.assumed;

  const rec = useMemo(() => {
    if (!merchant || !amountOk || !today) return null;
    return recommend(searchableCards, { merchant, amount, foreignCurrency: foreign, today }, data, pointValues.values);
  }, [merchant, amount, amountOk, foreign, data, searchableCards, today, pointValues.values]);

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
    captureSearch({ merchantId: m.id, merchantName: m.name ?? "Unknown", foreignCurrency: foreign });
  }

  function returnPath() {
    const params = new URLSearchParams();
    if (merchant) params.set("shop", merchant.id);
    const typed = amountText.trim();
    if (typed) params.set("amount", typed);
    if (foreign) params.set("fx", "1");
    const queryString = params.toString();
    return queryString ? `/?${queryString}` : "/";
  }

  function goToCards() {
    router.push(account.email ? "/wallet" : `/login?next=${encodeURIComponent("/wallet")}`);
  }

  const loading = merchant !== null && (pendingId === merchant.id || !ready || !today);
  const reportedCard = useRef("");

  useEffect(() => {
    if (!merchant || !amountOk || loading || !tiles) return;
    const overall = tiles.find((tile) => tile.slot === "overall" && tile.kind === "card");
    if (!overall || overall.kind !== "card") return;
    const card = overall.result.card;
    const key = `${merchant.id}|${foreign ? 1 : 0}|${amount}|${card.id}`;
    if (reportedCard.current === key) return;
    reportedCard.current = key;
    captureRecommendation({
      merchantName: merchant.name ?? "Unknown",
      cardId: card.id,
      cardName: card.name ?? "Unknown",
    });
  }, [merchant, amountOk, loading, tiles, foreign, amount]);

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
            {query.trim().length >= 2 && (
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
            {!parsedAmount.ok && <p className="mt-1 text-xs text-amber-700">{parsedAmount.message}</p>}
            {amountAssumed && <p className="mt-1 text-xs text-stone-600">Based on a £100 purchase.</p>}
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

        {ready && (
          <p className="mt-5 text-sm leading-relaxed text-stone-600">
            {account.email ? (
              wallet.ids.length > 0 ? (
                <>
                  Using {wallet.ids.length === 1 ? "1 card" : `${wallet.ids.length} cards`} from your wallet.{" "}
                  <Link href="/wallet" className="font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
                    Edit your cards
                  </Link>
                </>
              ) : (
                <Link href="/wallet" className="font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
                  Add your cards
                </Link>
              )
            ) : (
              <Link href="/login?next=/wallet" className="font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
                Sign up or log in to add your cards
              </Link>
            )}
          </p>
        )}
      </div>

      {ready && <SaveCards count={wallet.ids.length} loggedIn={Boolean(account.email)} onOpen={goToCards} />}

      <div className="mt-8">
        {!merchant && <SearchPrompt />}
        {merchant && !parsedAmount.ok && <p className="text-sm text-amber-800">{parsedAmount.message}</p>}
        {merchant && amountOk && loading && <TileSkeleton />}
        {merchant && amountOk && !loading && rec && tiles && (
          <>
            {amountAssumed && <p className="mb-3 text-sm font-medium text-stone-800">Based on a £100 purchase.</p>}
            <p className="mb-5 max-w-3xl text-base leading-relaxed text-stone-700">{rec.why}</p>
            <ComparisonTiles
              tiles={tiles}
              programs={data.programs}
              balances={points.balances}
              loggedIn={Boolean(account.email)}
              onAddCards={goToCards}
              signInHref={`/login?mode=login&next=${encodeURIComponent(returnPath())}`}
              createHref={`/login?mode=signup&next=${encodeURIComponent(returnPath())}`}
              onSavePointValue={(programId, pence) => pointValues.setValue(programId, pence)}
              onResetPointValue={(programId) => pointValues.setValue(programId, null)}
            />
            <p className="mx-auto mt-6 max-w-2xl text-center text-sm leading-relaxed text-stone-600">
              For information only. Not financial advice. Check the card issuer&apos;s terms before relying on a reward rate.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
