"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { fmtPercent, fmtPounds } from "@engine";
import type { Card, CardResult, ComparisonTile, Label, Program, TileBadge } from "@engine";
import { CardArt, formatChecked } from "@/components/card-art";
import { heldPoints, PointsHeld } from "@/components/PointsHeld";
import PromoNote from "@/components/PromoNote";
import { formatPromoOffer, promoKind, promoReminderSentence, promoValuePounds, type PersonalPromo } from "@/lib/access-rules";

const BADGE_LABEL: Record<TileBadge, string> = {
  overall: "Best overall",
  free: "Best with no fee",
  wallet: "Best card from your wallet",
};

const SHELL = "flex h-auto w-full flex-col rounded-2xl bg-white p-5";
const TILE = "tile-in flex h-full w-[82%] shrink-0 snap-start md:contents";

export function SearchPrompt() {
  return (
    <p className="mx-auto max-w-2xl text-base leading-relaxed text-stone-600">
      Pick a shop above. The first card is the best one you own. Then the best card overall, and the best card with no fee.
    </p>
  );
}

export function TileSkeleton() {
  return (
    <div className="animate-pulse motion-reduce:animate-none" aria-busy="true" aria-live="polite">
      <p className="sr-only">Working out the best cards</p>
      <div className="-mx-4 flex gap-3 overflow-hidden px-4 md:mx-0 md:grid md:grid-cols-3 md:px-0">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`${SHELL} h-[28rem] w-[82%] shrink-0 ring-1 ring-stone-200 md:w-auto`} aria-hidden>
            <div className="h-6 w-28 rounded-full bg-stone-200" />
            <div className="mx-auto mt-6 h-28 w-44 rounded-2xl bg-stone-100" />
            <div className="mt-5 h-4 w-3/4 rounded bg-stone-200" />
            <div className="mt-2 h-3 w-1/2 rounded bg-stone-100" />
            <div className="mt-6 h-8 w-28 rounded bg-stone-200" />
            <div className="mt-2 h-3 w-24 rounded bg-stone-100" />
            <div className="mt-8 space-y-2 rounded-xl bg-stone-50 p-3">
              <div className="h-3 w-full rounded bg-stone-200" />
              <div className="h-3 w-full rounded bg-stone-200" />
              <div className="h-3 w-2/3 rounded bg-stone-200" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ComparisonTiles({
  tiles,
  programs,
  balances,
  loggedIn,
  onAddCards,
  signInHref,
  createHref,
  onSavePointValue,
  onResetPointValue,
  offers = [],
  today = null,
  amount = 0,
  cardNames,
}: {
  tiles: ComparisonTile[];
  programs: Program[];
  balances: Record<string, number>;
  loggedIn: boolean;
  onAddCards: () => void;
  signInHref: string;
  createHref: string;
  onSavePointValue: (programId: string, pence: number) => void;
  onResetPointValue: (programId: string) => void;
  offers?: PersonalPromo[];
  today?: string | null;
  amount?: number;
  cardNames?: Map<string, string>;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);

  function onScroll() {
    const el = scroller.current;
    const child = el?.firstElementChild as HTMLElement | null;
    if (!el || !child) return;
    const gap = 12;
    const i = Math.round(el.scrollLeft / (child.offsetWidth + gap));
    setPage(Math.max(0, Math.min(tiles.length - 1, i)));
  }

  const shownCardIds = new Set(tiles.flatMap((tile) => (tile.kind === "card" ? [tile.result.card.id] : [])));
  const otherOffers = offers.filter((offer) => !shownCardIds.has(offer.cardId));

  function go(i: number) {
    const el = scroller.current;
    const child = el?.children[i] as HTMLElement | undefined;
    if (!el || !child) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: child.offsetLeft - el.offsetLeft, behavior: reduce ? "auto" : "smooth" });
  }

  return (
    <section aria-label="Best cards for this purchase">
      <div
        ref={scroller}
        onScroll={onScroll}
        className="-mx-4 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-4 pb-3 md:mx-0 md:grid md:grid-cols-3 md:items-start md:gap-4 md:overflow-visible md:px-0 md:pb-0"
      >
        {tiles.map((tile) => (
          <div key={tile.slot} className={TILE}>
            {tile.kind === "card" ? (
              <CardTile
                tile={tile}
                tiles={tiles}
                programs={programs}
                balances={balances}
                loggedIn={loggedIn}
                signInHref={signInHref}
                onSavePointValue={onSavePointValue}
                onResetPointValue={onResetPointValue}
                offers={offers}
                today={today}
                amount={amount}
              />
            ) : (
              <EmptyTile tile={tile} loggedIn={loggedIn} onAddCards={onAddCards} signInHref={signInHref} createHref={createHref} />
            )}
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-center gap-2 md:hidden">
        <p className="sr-only">Swipe sideways to see each card</p>
        {tiles.map((tile, i) => (
          <button
            key={tile.slot}
            type="button"
            aria-label={tileLabel(tile)}
            aria-current={page === i}
            onClick={() => go(i)}
            className="inline-flex size-11 items-center justify-center"
          >
            <span className={`block h-2 rounded-full ${page === i ? "w-6 bg-stone-800" : "w-2 bg-stone-300"}`} />
          </button>
        ))}
      </div>
      <p className="mt-2 text-center text-xs text-stone-500 md:hidden">Your card is first. Swipe for the best overall and the best free card.</p>
      {today && cardNames && <PromoNote promos={otherOffers} cardNames={cardNames} today={today} amount={amount} />}
      <p className="mx-auto mt-5 max-w-2xl text-center text-sm leading-relaxed text-stone-600">
        The pounds are what you get back on this purchase: cashback, the value of points, and any bonus, minus foreign fees. A yearly or monthly card fee is shown on the card and is not taken off. Insurance, lounge access and other perks are shown on the card, and are not turned into pounds.
      </p>
    </section>
  );
}

function tileLabel(tile: ComparisonTile): string {
  if (tile.kind === "card") return tile.badges.map((b) => BADGE_LABEL[b]).join(", ");
  if (tile.slot === "overall") return "Best overall";
  if (tile.slot === "free") return "Best with no fee";
  return "Best card from your wallet";
}

function CardTile({
  tile,
  tiles,
  programs,
  balances,
  loggedIn,
  signInHref,
  onSavePointValue,
  onResetPointValue,
  offers,
  today,
  amount,
}: {
  tile: Extract<ComparisonTile, { kind: "card" }>;
  tiles: ComparisonTile[];
  programs: Program[];
  balances: Record<string, number>;
  loggedIn: boolean;
  signInHref: string;
  onSavePointValue: (programId: string, pence: number) => void;
  onResetPointValue: (programId: string) => void;
  offers: PersonalPromo[];
  today: string | null;
  amount: number;
}) {
  const [open, setOpen] = useState(false);
  const r = tile.result;
  const lead = tile.slot === "wallet";
  const showGainHere = tile.slot === "wallet";
  const sameAsOverall =
    tile.slot !== "overall" &&
    tiles.some((other) => other.kind === "card" && other.slot === "overall" && other.result.card.id === r.card.id);
  const warnings = r.labels.filter((label) => label.kind === "warning");
  const cardOffers = today ? offers.filter((offer) => offer.cardId === r.card.id) : [];
  const alreadySaid = r.labels.filter((label) => /best guess/i.test(label.text)).map((label) => label.text);
  const tileNotes = r.labels.filter(
    (label) => label.kind !== "warning" && /for spending abroad|Rewards need|capped|applies to the first/i.test(label.text),
  );
  const perks = r.labels.filter(
    (label) => label.kind === "benefit" && !/for spending abroad|capped|applies to the first/i.test(label.text),
  );
  const shownOnTile = [
    ...warnings.map((label) => label.text),
    ...tileNotes.map((label) => label.text),
    ...perks.map((label) => label.text),
    ...alreadySaid,
  ];
  const holdingPoints = heldPoints(r.card, programs, balances) !== null;

  return (
    <article className={`${SHELL} min-w-0 ${lead ? "ring-2 ring-clay" : "ring-1 ring-stone-200"}`}>
      <div className="flex flex-wrap content-start gap-1.5">
        {tile.badges.map((b) => (
          <span
            key={b}
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${b === "wallet" ? "bg-clay text-white" : "bg-stone-100 text-stone-700"}`}
          >
            {BADGE_LABEL[b]}
          </span>
        ))}
      </div>

      <div className="mt-4 flex h-40 shrink-0 items-end justify-center">
        <CardArt card={r.card} size="lg" />
      </div>

      <div className="mt-4 min-h-[5.25rem]">
        <h3 className="text-base font-semibold leading-snug text-stone-900">{r.card.name}</h3>
        <p className="mt-0.5 text-sm text-stone-500">
          {shortIssuer(r.card.issuer)}
          {r.card.network && r.card.network !== r.card.issuer ? ` · ${r.card.network}` : ""}
        </p>
      </div>

      <div className="mt-3 min-h-[5.75rem] space-y-2 text-sm leading-snug">
        <div className="grid grid-cols-2 gap-2">
          <div className={holdingPoints ? "min-w-0" : "col-span-2 min-w-0"}>
            <FeeFact card={r.card} />
          </div>
          <PointsHeld card={r.card} programs={programs} balances={balances} />
        </div>
        {sameAsOverall && <p className="font-medium text-stone-800">Same as Best overall</p>}
        {tile.inWallet && tile.slot !== "wallet" && <p className="font-medium text-stone-800">In your wallet</p>}
        {tile.slot === "wallet" && r.netAmount === 0 && <p className="text-stone-700">No rewards on your cards here</p>}
      </div>

      <div>
        <ReturnFigure r={r} />
        {today &&
          cardOffers.map((offer) => (
            <OfferValue key={offer.id} offer={offer} today={today} amount={amount} />
          ))}
      </div>
      <div>
      <PointValueControl
        value={r.pointValue}
        loggedIn={loggedIn}
        signInHref={signInHref}
        onSave={onSavePointValue}
        onReset={onResetPointValue}
      />
      </div>
      <div>
        <PerkList perks={perks} />
      </div>
      <div>
      {r.unknowns.length > 0 && <p className="mt-3 text-sm font-medium text-amber-900">Part of this is unconfirmed.</p>}
      {warnings.map((label) => (
        <p key={label.text} className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium leading-relaxed text-amber-900 ring-1 ring-amber-200">
          {plainWarning(label.text)}
        </p>
      ))}
      {tileNotes.map((label) => (
        <p
          key={label.text}
          className={`mt-3 text-sm font-medium leading-relaxed ${label.kind === "benefit" ? "text-emerald-800" : "text-amber-900"}`}
        >
          {label.text}
        </p>
      ))}
      {!sameAsHeadline(r) && (
      <ul className="mt-4 space-y-2 rounded-2xl bg-stone-50 px-3 py-3 text-sm">
        {r.parts.length > 1 && r.netAmount !== null && (
          <li className="text-stone-500">How the {fmtPounds(r.netAmount)} is made up</li>
        )}
        {r.parts.length === 0 && <li className="text-stone-500">No breakdown for this shop.</li>}
        {r.parts.map((p) => (
          <li key={p.kind} className="flex items-baseline justify-between gap-3">
            <span className="text-stone-600">
              {p.label}
              {p.kind === "points" && r.maths.some((m) => m.includes("Cardmaxxer valuation")) ? " (Cardmaxxer valuation)" : ""}
            </span>
            <span className={`shrink-0 tabular-nums ${p.amount !== null && p.amount < 0 ? "text-red-700" : "text-stone-900"}`}>
              {p.amount === null ? "unknown" : fmtPounds(p.amount)}
            </span>
          </li>
        ))}
      </ul>
      )}
      </div>
      <div>
      {/* Every rate shows its source and last-checked date (CLAUDE.md rule 4). */}
      <p className="mt-3 text-xs leading-relaxed text-stone-500">
        {r.sources[0] ? (
          <>
            Source:{" "}
            {r.sources[0].url ? (
              <a href={r.sources[0].url} target="_blank" rel="noopener noreferrer" className="text-clay-ink underline">
                {r.sources[0].title}
              </a>
            ) : (
              <span>{r.sources[0].title} (link missing)</span>
            )}{" "}
            <span className="whitespace-nowrap">· checked {formatChecked(r.sources[0].last_checked)}</span>
          </>
        ) : (
          <span className="text-amber-800">Source: missing</span>
        )}
      </p>
      </div>
      <div>
      {showGainHere && <p className="mt-3 text-sm leading-relaxed text-stone-700">{gainCopy(tile.gainVsOverall, r, overallOf(tiles))}</p>}

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="mt-3 inline-flex min-h-11 items-center self-start text-sm font-medium text-stone-900 underline decoration-stone-300 underline-offset-4"
      >
        {open ? "Hide the maths" : "Show the maths"}
      </button>

      {open && <FullMaths r={r} shownWarnings={shownOnTile} />}
      </div>
    </article>
  );
}

function PointValueControl({
  value,
  loggedIn,
  signInHref,
  onSave,
  onReset,
}: {
  value: CardResult["pointValue"];
  loggedIn: boolean;
  signInHref: string;
  onSave: (programId: string, pence: number) => void;
  onReset: (programId: string) => void;
}) {
  const [text, setText] = useState(value ? value.pence.toFixed(2) : "");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setText(value ? value.pence.toFixed(2) : "");
    setError("");
  }, [value?.pence, value?.source, value?.programId]);

  if (!value) return null;
  const current = value;
  const shown = `${current.pence.toFixed(2).replace(/0$/, "").replace(/\.0$/, "")}p`;

  if (!loggedIn) {
    return (
      <div className="mt-3 rounded-2xl bg-stone-50 px-3 py-3">
        <p className="text-sm text-stone-800">
          1 {current.name} = {shown}
        </p>
        <label className="mt-2 block text-xs font-medium text-stone-600">
          Your value, in pence
          <input disabled value={current.pence.toFixed(2)} className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-100 px-3 py-2 text-sm text-stone-500" />
        </label>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">Sign in to set your own value. It changes the ranking for you only.</p>
        <Link href={signInHref} className="mt-2 inline-flex text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
          Sign in
        </Link>
      </div>
    );
  }

  function save() {
    const match = text.trim().match(/^\d+(\.\d{1,2})?$/);
    const n = match ? Number(match[0]) : NaN;
    if (!Number.isFinite(n) || n < 0.01 || n > 10) {
      setError("Enter a value from 0.01p to 10.00p, with up to two decimal places.");
      return;
    }
    setError("");
    onSave(current.programId, Math.round(n * 100) / 100);
    setSaved(true);
  }

  return (
    <form
      className="mt-3 rounded-2xl bg-stone-50 px-3 py-3"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <p className="text-sm text-stone-800">
        1 {current.name} = {shown}
        {current.source === "yours" && <span className="ml-2 font-medium">Your value</span>}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-stone-600">This changes the ranking for you only.</p>
      <label className="mt-2 block text-xs font-medium text-stone-600">
        Your value, in pence
        <input
          inputMode="decimal"
          value={text}
          onChange={(event) => {
            setError("");
            setSaved(false);
            setText(event.target.value);
          }}
          className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-stone-800"
        />
      </label>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {saved && !error && (
        <p role="status" className="mt-2 text-sm font-medium text-stone-800">
          Saved. This ranking now uses your value.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="submit" className="inline-flex min-h-11 items-center rounded-xl bg-clay px-4 text-sm font-medium text-white hover:bg-clay-deep">
          Save
        </button>
        {current.source === "yours" && (
          <button type="button" onClick={() => onReset(current.programId)} className="text-sm font-medium text-stone-600 underline decoration-stone-300 underline-offset-4">
            Reset to default
          </button>
        )}
      </div>
    </form>
  );
}

function OfferValue({
  offer,
  today,
  amount,
}: {
  offer: PersonalPromo;
  today: string;
  amount: number;
}) {
  const points = promoKind(offer) === "points";
  const value = points ? null : promoValuePounds(amount, offer.percent);
  return (
    <div className="mt-4 border-t border-stone-200 pt-3">
      <p className="font-serif text-2xl font-semibold tracking-tight text-stone-950 tabular-nums">
        {points ? formatPromoOffer(offer) : value === null ? "Unknown" : fmtPounds(value)}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-stone-800">
        Personalised offer. {promoReminderSentence({ kind: promoKind(offer), percent: offer.percent, expiresOn: offer.expiresOn, today })}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-stone-600">
        {points ? "Not included above. A points multiplier is not turned into pounds." : "Not included above."}
      </p>
    </div>
  );
}

function perkRow(label: Label): { title: string; detail: string | null } {
  if (label.perk === "lounge") return { title: "Lounge access", detail: label.text };
  if (label.perk === "cover") return { title: "Travel cover", detail: label.text };
  if (/section 75/i.test(label.text)) return { title: "Purchase protection", detail: label.text };
  return { title: label.text, detail: null };
}

function PerkList({ perks }: { perks: Label[] }) {
  if (perks.length === 0) return null;
  return (
    <div className="mt-4 rounded-xl bg-emerald-50 px-3 py-3 ring-1 ring-emerald-200">
      <p className="text-sm font-semibold text-emerald-950">Other benefits</p>
      <ul className="mt-2 space-y-2.5">
        {perks.map((label) => {
          const row = perkRow(label);
          const detail = row.detail && row.detail.toLowerCase() === row.title.toLowerCase() ? null : row.detail;
          return (
            <li key={label.text}>
              <p className="text-sm font-semibold leading-snug text-emerald-950">{row.title}</p>
              {detail && <p className="text-sm leading-snug text-emerald-900">{detail}</p>}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs leading-relaxed text-emerald-900">Not part of the £ above.</p>
    </div>
  );
}

function sameAsHeadline(r: CardResult) {
  if (r.parts.length !== 1 || r.netAmount === null || r.parts[0].amount === null) return false;
  return Math.abs(r.parts[0].amount - r.netAmount) < 0.005;
}

function purchaseLine(r: CardResult) {
  if (r.netPercent === null) return null;
  const pct = fmtPercent(r.netPercent);
  if (!sameAsHeadline(r)) return `${pct} of this purchase`;
  if (r.parts[0].kind === "bonus") return `${pct} bonus on this purchase`;
  if (r.parts[0].kind === "cashback") return `${pct} cashback on this purchase`;
  return `${pct} of this purchase`;
}

function ReturnFigure({ r }: { r: CardResult }) {
  const figure = "font-serif text-4xl leading-none";
  const line = purchaseLine(r);
  if (r.netAmount !== null && r.netPercent !== null && line) {
    const loss = r.netAmount < 0;
    return (
      <div className="mt-5">
        <p className={`${figure} font-semibold tabular-nums ${loss ? "text-red-700" : "text-stone-900"}`}>{fmtPounds(r.netAmount)}</p>
        <p className="mt-2 text-sm text-stone-600">{line}</p>
      </div>
    );
  }
  if (r.points) {
    return (
      <div className="mt-5">
        <p className={`${figure} font-semibold tabular-nums text-stone-900`}>{r.points.amount.toLocaleString("en-GB")}</p>
        <p className="mt-2 text-sm text-stone-600">{r.points.name}</p>
        <p className="mt-1 text-xs text-amber-800">Pound value unknown, so this is not ranked against cards with a £ return.</p>
      </div>
    );
  }
  return (
    <div className="mt-4">
      <p className={`${figure} font-semibold text-stone-500`}>Unknown</p>
      <p className="mt-1 text-sm text-stone-500">We can&apos;t price this card for this shop.</p>
    </div>
  );
}

function FullMaths({ r, shownWarnings }: { r: CardResult; shownWarnings: string[] }) {
  const extraLabels = r.labels.filter((label) => !shownWarnings.includes(label.text));
  const extraSources = r.sources.slice(1);
  return (
    <div className="mt-3 border-t border-stone-100 pt-3">
      <ul className="space-y-1 text-sm leading-relaxed text-stone-700">
        {r.maths.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      {r.unknowns.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm text-amber-800">
          {r.unknowns.map((u) => (
            <li key={u}>Unknown: {u}</li>
          ))}
        </ul>
      )}
      {extraLabels.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {extraLabels.map((l) => (
            <Chip key={l.text} label={l} />
          ))}
        </div>
      )}
      {extraSources.length > 0 && (
      <div className="mt-3 space-y-1 text-xs leading-relaxed text-stone-500">
        {extraSources.map((s) => (
          <p key={`${s.url}-${s.title}`}>
            Source:{" "}
            {s.url ? (
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-clay-ink underline">
                {s.title}
              </a>
            ) : (
              <span>{s.title} (link missing)</span>
            )}{" "}
            <span className="whitespace-nowrap">· checked {formatChecked(s.last_checked)}</span>
          </p>
        ))}
      </div>
      )}
    </div>
  );
}

function EmptyTile({
  tile,
  loggedIn,
  onAddCards,
  signInHref,
  createHref,
}: {
  tile: Extract<ComparisonTile, { kind: "empty" }>;
  loggedIn: boolean;
  onAddCards: () => void;
  signInHref: string;
  createHref: string;
}) {
  const lead = tile.slot === "wallet";
  const frame = lead ? "ring-2 ring-clay" : "ring-1 ring-stone-200";
  const title = tile.slot === "overall" ? "Best overall" : tile.slot === "free" ? "Best with no fee" : "Best card from your wallet";
  let body = "Nothing to show for this shop yet.";
  if (tile.slot === "overall" && tile.reason === "none") body = "No card has a confirmed pound return for this shop.";
  if (tile.slot === "free" && tile.reason === "none") body = "No free card has a confirmed pound return. Free means no annual fee and no monthly fee.";
  if (tile.slot === "wallet" && tile.reason === "none") body = "None of your cards can be priced for this shop yet.";
  if (tile.reason === "no_wallet" && !loggedIn) body = "Log into your account to see this option.";
  if (tile.reason === "no_wallet" && loggedIn) body = "Your wallet is empty. Add the cards you own and we will pick the best one for this shop.";

  return (
    <article className={`${SHELL} min-h-72 ${frame}`}>
      <div>
        <Badge lead={lead}>{title}</Badge>
      </div>
      <div />
      <p className="mt-6 text-sm leading-relaxed text-stone-600">{body}</p>
      <div />
      <div />
      <div />
      <div />
      <div />
      <div />
      <div className="mt-6 flex flex-wrap content-end gap-2">
        {tile.reason === "no_wallet" && !loggedIn && (
          <>
            <Link href={signInHref} className="inline-flex min-h-11 items-center rounded-xl bg-clay px-4 text-sm font-medium text-white hover:bg-clay-deep">
              Sign in
            </Link>
            <Link href={createHref} className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-medium text-stone-900 ring-1 ring-stone-300 hover:bg-stone-50">
              Create account
            </Link>
          </>
        )}
        {tile.reason === "no_wallet" && loggedIn && (
          <button type="button" onClick={onAddCards} className="self-start rounded-xl bg-clay px-4 py-2.5 text-sm font-medium text-white hover:bg-clay-deep">
            Add cards to your wallet
          </button>
        )}
      </div>
    </article>
  );
}

function Badge({ children, lead = false }: { children: string; lead?: boolean }) {
  return (
    <span className={`inline-flex self-start rounded-full px-2.5 py-1 text-xs font-medium ${lead ? "bg-clay text-white" : "bg-stone-100 text-stone-700"}`}>
      {children}
    </span>
  );
}

function overallOf(tiles: ComparisonTile[]): CardResult | null {
  const tile = tiles.find((t) => t.kind === "card" && t.badges.includes("overall"));
  return tile && tile.kind === "card" ? tile.result : null;
}

function gainCopy(gain: number | null, wallet: CardResult | null, overall: CardResult | null): string {
  if (wallet && overall && wallet.netAmount !== null && overall.netAmount !== null && wallet.netAmount > overall.netAmount) {
    return "Your card's confirmed return is higher, but we still list the fully known card as best overall.";
  }
  if (gain === null) return "We can't show a pound difference yet, because a number is missing.";
  if (gain === 0) return "Already the best return.";
  return `You'd gain ${fmtPounds(gain)} on this purchase with the best overall card.`;
}

function plainWarning(text: string): string {
  if (/needs review/i.test(text)) return "We have not finished checking one source for this card.";
  if (/conflicting/i.test(text)) return "Two sources for this card disagree.";
  if (/expired/i.test(text)) return "A source for this card is out of date.";
  if (/best guess/i.test(text)) return "The shop category is our best guess, and has not been checked yet.";
  return text;
}

function FeeFact({ card }: { card: Card }) {
  const fact = feeFact(card);
  return (
    <div className="min-w-0 rounded-xl bg-stone-100 px-3 py-2.5">
      <p className="font-serif text-xl leading-none tabular-nums text-stone-950">{fact.figure}</p>
      <p className="mt-1.5 text-xs leading-snug text-stone-700">{fact.caption}</p>
    </div>
  );
}

function feeFact(card: Card): { figure: string; caption: string } {
  const annual = card.annual_fee;
  const monthly = card.monthly_fee;
  const annualPaid = typeof annual === "number" && annual > 0;
  const monthlyPaid = typeof monthly === "number" && monthly > 0;
  if (annualPaid && monthlyPaid) return { figure: feeMoney(annual), caption: `a year, plus ${feeMoney(monthly)} a month. Not taken off` };
  if (annualPaid && monthly === null) return { figure: feeMoney(annual), caption: "a year. Monthly fee unknown. Not taken off" };
  if (annualPaid) return { figure: feeMoney(annual), caption: "a year, not taken off" };
  if (monthlyPaid && annual === null) return { figure: feeMoney(monthly), caption: "a month. Yearly fee unknown. Not taken off" };
  if (monthlyPaid) return { figure: feeMoney(monthly), caption: "a month, not taken off" };
  if (annual === null) return { figure: "Unknown", caption: "Yearly fee" };
  if (monthly === null) return { figure: "Unknown", caption: "Monthly fee" };
  return { figure: "No fee", caption: "Nothing to pay each year" };
}

function feeMoney(amount: number) {
  return Number.isInteger(amount) ? `£${amount.toLocaleString("en-GB")}` : fmtPounds(amount);
}

function shortIssuer(issuer: string | null) {
  return (issuer ?? "Issuer unknown").replace(/\s*\(.*\)$/, "");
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
