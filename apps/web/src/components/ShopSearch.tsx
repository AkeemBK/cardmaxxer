"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { recommend, pickTiles } from "@engine";
import type { ComparisonTile, Merchant } from "@engine";
import type { SiteData } from "@/lib/data";
import { useAccount } from "@/lib/account";
import { mergeCards, useCardEdits } from "@/lib/card-edits";
import { usePointValues } from "@/lib/point-values";
import { usePoints } from "@/lib/points";
import { captureRecommendation, captureSearch } from "@/lib/analytics";
import { usePromos } from "@/lib/promos";
import { useWallet } from "@/lib/wallet";
import ComparisonTiles, { TileSkeleton } from "@/components/ComparisonTiles";
import HomeIntro, { HomePoints } from "@/components/HomeIntro";
import ShopLogo from "@/components/ShopLogo";

function SaveCards({ count, loggedIn, onOpen }: { count: number; loggedIn: boolean; onOpen: () => void }) {
  const saved = loggedIn && count > 0;
  const title = saved ? "Your cards are saved" : "Add your cards once";
  const body = saved
    ? `We use ${count === 1 ? "that card" : "those cards"} to pick the best one you own. We never ask for the number on the card.`
    : loggedIn
      ? "Tick the cards you own. We only keep the name, so the next search already knows which cards to compare."
      : "Sign up or log in first. Then tick the cards you own. We'll never ask for the number on the card.";

  return (
    <section className="flex flex-col gap-4 border-t border-stone-200 pt-6 sm:flex-row sm:items-center sm:justify-between" aria-labelledby="save-cards-title">
      <div className="max-w-xl">
        <h2 id="save-cards-title" className="text-base font-semibold text-stone-900">
          {title}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-stone-600">{body}</p>
      </div>
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay"
      >
        {saved ? "Edit your cards" : "Add your cards"}
      </button>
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

function AnswerLine({ tiles, why }: { tiles: ComparisonTile[]; why: string }) {
  const wallet = tiles.find((tile) => tile.slot === "wallet");
  const overall = tiles.find((tile) => tile.slot === "overall" && tile.kind === "card");
  if (!wallet || wallet.kind !== "card") return why;
  const name = wallet.result.card.name ?? "Your card";
  const back = wallet.result.headline;
  const same = overall?.kind === "card" && overall.result.card.id === wallet.result.card.id;
  const best = overall?.kind === "card" ? overall.result.card.name ?? "Another card" : null;
  return (
    <>
      <strong className="font-semibold text-stone-950">{name}</strong>
      {", "}
      <strong className="font-semibold text-stone-950">{back}</strong>
      {same ? ". Best you own, and best overall." : ". Best you own."}
      {!same && best && (
        <>
          {" "}
          <strong className="font-semibold text-stone-950">{best}</strong>
          {". Best overall."}
        </>
      )}
    </>
  );
}

function resultNotes(tiles: ComparisonTile[]): string[] {
  const notes: string[] = [];
  for (const tile of tiles) {
    if (tile.kind !== "card") continue;
    for (const label of tile.result.labels) {
      if (/best guess/i.test(label.text)) notes.push("The shop category is our best guess, and has not been checked yet.");
      if (/needs review|conflicting|expired/i.test(label.text)) notes.push("One source is still unchecked.");
    }
  }
  return [...new Set(notes)];
}

export default function ShopSearch({ data }: { data: SiteData }) {
  const params = useSearchParams();
  const startingShop = data.merchants.find((item) => item.id === params.get("shop")) ?? null;
  const [query, setQuery] = useState(startingShop?.name ?? "");
  const [merchant, setMerchant] = useState<Merchant | null>(startingShop);
  const amountParam = params.get("amount");
  const [amountText, setAmountText] = useState(amountParam === null ? "100" : amountParam);
  const [foreign, setForeign] = useState(params.get("fx") === "1");
  const [listOpen, setListOpen] = useState(false);
  const [active, setActive] = useState(0);
  const shopBox = useRef<HTMLDivElement>(null);
  const today = useSyncExternalStore(subscribeToday, todayOnClient, () => null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const router = useRouter();

  const account = useAccount();
  const edits = useCardEdits();
  const cards = useMemo(() => mergeCards(data.cards, edits.drafts), [data.cards, edits.drafts]);
  const validIds = useMemo(() => new Set(cards.map((card) => card.id)), [cards]);
  const catalogue = useMemo(
    () => ({ merchantIds: new Set(data.merchants.map((merchant) => merchant.id)), cardIds: validIds }),
    [data.merchants, validIds],
  );
  const wallet = useWallet(validIds, account.email);
  const promos = usePromos(account.email, catalogue);
  const points = usePoints(account.email);
  const pointValues = usePointValues(account.email);
  const ready = account.ready && wallet.ready && edits.ready && points.ready && pointValues.ready && promos.ready;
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
    // Personalised offers are a reminder on the card. They are not an input to recommend().
    return recommend(searchableCards, { merchant, amount, foreignCurrency: foreign, today }, data, pointValues.values);
  }, [merchant, amount, amountOk, foreign, data, searchableCards, today, pointValues.values]);

  const shopPromos = useMemo(() => {
    if (!merchant) return [];
    return promos.promos.filter((promo) => promo.merchantId === merchant.id && wallet.ids.includes(promo.cardId));
  }, [merchant, promos.promos, wallet.ids]);
  const cardNames = useMemo(() => new Map(cards.map((card) => [card.id, card.name ?? "Unnamed card"])), [cards]);

  const tiles = useMemo(() => (rec ? pickTiles(rec.results, wallet.ids) : null), [rec, wallet.ids]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (!listOpen) return;
    function onPointer(event: MouseEvent) {
      if (!shopBox.current?.contains(event.target as Node)) setListOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [listOpen]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (merchant) {
      next.set("shop", merchant.id);
      next.set("amount", amountText.trim());
      if (foreign) next.set("fx", "1");
    }
    const queryString = next.toString();
    const href = queryString ? `/?${queryString}` : "/";
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== href) router.replace(href, { scroll: false });
  }, [merchant, amountText, foreign, router]);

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
    <>
      <div className="grid w-full items-start gap-8 px-5 pt-8 pb-2 sm:px-8 sm:pt-10 md:grid-cols-2 md:gap-x-14 lg:pt-12">
        <HomeIntro />
        <div id="shop-search" className="scroll-mt-24">
        <label htmlFor="shop" className="block text-sm font-medium text-stone-700">
          Shop
        </label>
        {merchant ? (
          <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
            <span className="flex min-w-0 items-center gap-3 text-stone-950">
              <ShopLogo id={merchant.id} name={merchant.name} />
              <span className="min-w-0 truncate">
                <span className="font-medium">{merchant.name}</span>
                {merchant.group && <span className="text-stone-500"> · {merchant.group}</span>}
              </span>
            </span>
            <button
              type="button"
              className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4"
              onClick={() => {
                setMerchant(null);
                setQuery("");
                setPendingId(null);
                setListOpen(false);
              }}
            >
              Change
            </button>
          </div>
        ) : (
          <div className="mt-2" ref={shopBox}>
            <input
              id="shop"
              type="search"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={listOpen && query.trim().length >= 2}
              aria-controls="shop-list"
              aria-activedescendant={listOpen && suggestions[active] ? `shop-opt-${suggestions[active].id}` : undefined}
              autoComplete="off"
              placeholder="Start typing a shop"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setListOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setListOpen(false);
                  return;
                }
                if (!listOpen || suggestions.length === 0) return;
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((index) => Math.min(suggestions.length - 1, index + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((index) => Math.max(0, index - 1));
                } else if (e.key === "Enter" && suggestions[active]) {
                  e.preventDefault();
                  choose(suggestions[active]);
                  setListOpen(false);
                }
              }}
              className="w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-base outline-none placeholder:text-stone-500 focus:border-clay focus:ring-2 focus:ring-clay/20"
            />
            {listOpen && query.trim().length >= 2 && (
              <ul id="shop-list" role="listbox" className="shop-menu mt-2 max-h-72 w-full overflow-auto rounded-2xl border border-line bg-white py-1 shadow-xl">
                {suggestions.length === 0 && <li className="px-4 py-3 text-sm text-stone-500">No shops found. We cover {data.merchants.length} UK shops so far.</li>}
                {suggestions.map((m, index) => (
                  <li key={m.id} role="presentation">
                    <button
                      id={`shop-opt-${m.id}`}
                      type="button"
                      role="option"
                      aria-selected={index === active}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => {
                        choose(m);
                        setListOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 px-3 py-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-clay ${index === active ? "bg-stone-100" : "hover:bg-stone-50"}`}
                    >
                      <ShopLogo id={m.id} name={m.name} />
                      <span className="min-w-0">
                        <span className="font-medium text-stone-900">{m.name}</span>
                        {m.group && <span className="text-sm text-stone-500"> · {m.group}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="mt-4">
          <label htmlFor="amount" className="block text-sm font-medium text-stone-700">
            Amount
          </label>
          <div className="mt-2 flex items-center rounded-xl border border-stone-200 bg-white px-4 focus-within:border-clay focus-within:ring-2 focus-within:ring-clay/20">
            <span className="text-stone-600">£</span>
            <input
              id="amount"
              inputMode="decimal"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value.replace(/[^0-9.]/g, ""))}
              className="w-full bg-transparent px-1 py-3 text-base outline-none"
            />
          </div>
          {!parsedAmount.ok && <p className="mt-2 text-sm font-medium text-amber-800">{parsedAmount.message}</p>}
          {amountAssumed && <p className="mt-2 text-sm font-medium text-stone-800">No amount typed, so this uses £100.</p>}
        </div>
        <label className="mt-4 flex min-h-12 cursor-pointer items-center justify-between gap-4 rounded-xl border border-stone-200 px-4 has-[:checked]:border-clay has-[:checked]:bg-clay/5">
          <span className="text-sm font-medium text-stone-900">Paying in a foreign currency</span>
          <span className="relative inline-flex h-7 w-12 shrink-0">
            <input
              type="checkbox"
              checked={foreign}
              onChange={(event) => setForeign(event.target.checked)}
              className="peer sr-only"
            />
            <span className="pointer-events-none absolute inset-0 rounded-full bg-stone-300 transition-colors duration-160 ease-out peer-checked:bg-clay peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-clay motion-reduce:transition-none" />
            <span className="pointer-events-none absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow-sm transition-transform duration-160 ease-out peer-checked:translate-x-5 motion-reduce:transition-none" />
          </span>
        </label>

        {ready && account.email && wallet.ids.length > 0 && (
          <p className="mt-5 text-sm leading-relaxed text-stone-600">
            Using {wallet.ids.length === 1 ? "1 card" : `${wallet.ids.length} cards`} from your wallet.{" "}
            <Link href="/wallet" className="font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
              Edit your cards
            </Link>
          </p>
        )}
        </div>
      </div>

      <div className="px-5 pb-6 sm:px-8">
        <HomePoints />
      </div>

      {ready && !merchant && (
        <div className="px-5 pb-8 sm:px-8">
          <SaveCards count={wallet.ids.length} loggedIn={Boolean(account.email)} onOpen={goToCards} />
        </div>
      )}

      {merchant && (
        <section className="bg-paper" aria-label="Cards for this shop">
          <div className="w-full px-5 py-10 sm:px-8 sm:py-12">
            {merchant && !parsedAmount.ok && <p className="text-sm font-medium text-amber-800">{parsedAmount.message}</p>}
            {merchant && amountOk && loading && <TileSkeleton />}
            {merchant && amountOk && !loading && rec && tiles && (
              <div key={merchant.id}>
                {amountAssumed && <p className="mb-3 text-base font-medium text-stone-800">No amount typed, so this uses £100.</p>}
                <div className="mb-6">
                  <p className="text-lg leading-snug text-stone-900"><AnswerLine tiles={tiles} why={rec.why} /></p>
                  {resultNotes(tiles).length > 0 && (
                    <p className="mt-2 text-sm leading-snug text-stone-600">{resultNotes(tiles).join(" ")}</p>
                  )}
                </div>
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
                  offers={shopPromos}
                  today={promos.today}
                  amount={amount}
                  cardNames={cardNames}
                />
                <p className="mt-8 max-w-prose text-pretty text-sm leading-relaxed text-stone-600">
                  For information only. Not financial advice. Check the card issuer&apos;s terms before relying on a reward rate.
                </p>
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
