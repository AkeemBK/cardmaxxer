"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { fmtPercent, fmtPounds } from "@engine";
import type { Card, CardResult, ComparisonTile, Label, Program, TileBadge } from "@engine";
import { CardArt, formatChecked } from "@/components/card-art";
import { PointsHeld } from "@/components/PointsHeld";

const BADGE_LABEL: Record<TileBadge, string> = {
  overall: "Best overall",
  free: "Best free",
  wallet: "Best card from your wallet",
};

const SHELL = "flex h-full w-full flex-col rounded-3xl bg-white p-5";

export function SearchPrompt() {
  return (
    <p className="mx-auto max-w-2xl text-base leading-relaxed text-stone-600">
      Pick a shop above. You will see the best overall card, the best card with no fee, and the best card you own.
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
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 md:mx-0 md:grid md:grid-cols-3 md:items-stretch md:gap-4 md:overflow-visible md:px-0 md:pb-0"
      >
        {tiles.map((tile) => (
          <div key={tile.slot} className="flex w-[82%] shrink-0 snap-start md:h-full md:w-auto">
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
            className={`h-2 rounded-full ${page === i ? "w-6 bg-stone-800" : "w-2 bg-stone-300"}`}
          />
        ))}
      </div>
      <p className="mt-2 text-center text-xs text-stone-500 md:hidden">Swipe to see the other cards</p>
      <p className="mx-auto mt-5 max-w-2xl text-center text-xs leading-relaxed text-stone-500">
        The pounds are what you get back on this purchase: cashback, the value of points, and any bonus, minus foreign fees. A yearly or monthly card fee is shown on the card and is not taken off. Perks such as insurance are listed in the maths, not turned into pounds.
      </p>
    </section>
  );
}

function tileLabel(tile: ComparisonTile): string {
  if (tile.kind === "card") return tile.badges.map((b) => BADGE_LABEL[b]).join(", ");
  if (tile.slot === "overall") return "Best overall";
  if (tile.slot === "free") return "Best free";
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
}: {
  tile: Extract<ComparisonTile, { kind: "card" }>;
  tiles: ComparisonTile[];
  programs: Program[];
  balances: Record<string, number>;
  loggedIn: boolean;
  signInHref: string;
  onSavePointValue: (programId: string, pence: number) => void;
  onResetPointValue: (programId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const r = tile.result;
  const winner = tile.badges.includes("overall");
  const showGainHere = tile.slot === "wallet";

  return (
    <article className={`${SHELL} ${winner ? "shadow-[0_16px_40px_rgba(21,36,51,0.08)] ring-1 ring-stone-900/15" : "shadow-[0_1px_2px_rgba(21,36,51,0.04)] ring-1 ring-stone-200"}`}>
      <div className="flex flex-wrap gap-1.5">
        {tile.badges.map((b) => (
          <span key={b} className="inline-flex rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-medium tracking-wide text-stone-700">
            {BADGE_LABEL[b]}
          </span>
        ))}
      </div>

      <div className="mt-4">
        <CardArt card={r.card} size="lg" />
      </div>

      <h3 className="mt-4 text-base font-semibold leading-snug text-stone-900">{r.card.name}</h3>
      <p className="mt-0.5 text-sm text-stone-500">
        {shortIssuer(r.card.issuer)}
        {r.card.network && r.card.network !== r.card.issuer ? ` · ${r.card.network}` : ""}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-stone-500">{feeLine(r.card)}</p>
      <PointsHeld card={r.card} programs={programs} balances={balances} />
      {tile.inWallet && tile.slot !== "wallet" && <p className="mt-2 text-sm font-medium text-stone-800">In your wallet</p>}
      {tile.slot === "wallet" && r.netAmount === 0 && <p className="mt-2 text-sm text-stone-700">None of your cards earn rewards here.</p>}

      <ReturnFigure r={r} />
      <PointValueControl
        value={r.pointValue}
        loggedIn={loggedIn}
        signInHref={signInHref}
        onSave={onSavePointValue}
        onReset={onResetPointValue}
      />

      {r.unknowns.length > 0 && <p className="mt-2 text-xs text-amber-800">Part of this is unconfirmed.</p>}
      {/* Important notes stay visible on the tile, not only inside "Show the maths":
          warnings, conditions (caps, required accounts, guessed categories, spending abroad) and perks. */}
      {r.labels
        .filter((l) => l.kind === "warning" || /best guess|for spending abroad|Rewards need|capped|applies to the first/i.test(l.text))
        .map((l) => (
          <p key={l.text} className={`mt-2 text-xs ${l.kind === "benefit" ? "text-emerald-800" : "text-amber-800"}`}>
            {l.text}
          </p>
        ))}
      {r.labels.some((l) => l.kind === "benefit" && !/for spending abroad/i.test(l.text)) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {r.labels
            .filter((l) => l.kind === "benefit" && !/for spending abroad/i.test(l.text))
            .map((l) => (
              <span key={l.text} className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] text-emerald-800 ring-1 ring-emerald-200">
                {l.text}
              </span>
            ))}
        </div>
      )}

      <ul className="mt-4 space-y-2 rounded-2xl bg-stone-50 px-3 py-3 text-sm">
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

      {/* Every rate shows its source and last-checked date (CLAUDE.md rule 4). */}
      <p className="mt-2 text-xs leading-relaxed text-stone-500">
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
            · checked {formatChecked(r.sources[0].last_checked)}
          </>
        ) : (
          <span className="text-amber-800">Source: missing</span>
        )}
      </p>

      {showGainHere && <p className="mt-3 text-sm leading-relaxed text-stone-700">{gainCopy(tile.gainVsOverall, r, overallOf(tiles))}</p>}

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="mt-auto self-start pt-4 text-sm font-medium text-stone-900 underline decoration-stone-300 underline-offset-4"
      >
        {open ? "Hide the maths" : "Show the maths"}
      </button>

      {open && <FullMaths r={r} />}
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
        <p className="mt-2 text-sm text-stone-600">Sign in to set your own value. It changes the ranking for you only.</p>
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
      <label className="mt-2 block text-xs font-medium text-stone-600">
        Your value, in pence
        <input
          inputMode="decimal"
          value={text}
          onChange={(event) => {
            setError("");
            setText(event.target.value);
          }}
          className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-stone-800"
        />
      </label>
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
      <div className="mt-2 flex flex-wrap gap-3">
        <button type="submit" className="text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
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

function ReturnFigure({ r }: { r: CardResult }) {
  if (r.netAmount !== null && r.netPercent !== null) {
    const loss = r.netAmount < 0;
    return (
      <div className="mt-4">
        <p className={`text-4xl font-semibold tracking-tight tabular-nums ${loss ? "text-red-700" : "text-stone-900"}`}>{fmtPounds(r.netAmount)}</p>
        <p className="mt-1 text-sm text-stone-500">{fmtPercent(r.netPercent)} of this purchase</p>
      </div>
    );
  }
  if (r.points) {
    return (
      <div className="mt-4">
        <p className="text-4xl font-semibold tracking-tight tabular-nums text-stone-900">{r.points.amount.toLocaleString("en-GB")}</p>
        <p className="mt-1 text-sm text-stone-500">{r.points.name}</p>
        <p className="mt-1 text-xs text-amber-800">Pound value unknown, so this is not ranked against cards with a £ return.</p>
      </div>
    );
  }
  return (
    <div className="mt-4">
      <p className="text-4xl font-semibold text-stone-500">Unknown</p>
      <p className="mt-1 text-sm text-stone-500">We can&apos;t price this card for this shop.</p>
    </div>
  );
}

function FullMaths({ r }: { r: CardResult }) {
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
      {r.labels.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {r.labels.map((l) => (
            <Chip key={l.text} label={l} />
          ))}
        </div>
      )}
      <div className="mt-3 space-y-1 text-xs leading-relaxed text-stone-500">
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
  const title = tile.slot === "overall" ? "Best overall" : tile.slot === "free" ? "Best free" : "Best card from your wallet";
  let body = "Nothing to show for this shop yet.";
  if (tile.slot === "overall" && tile.reason === "none") body = "No card has a confirmed pound return for this shop.";
  if (tile.slot === "free" && tile.reason === "none") body = "No free card has a confirmed pound return. Free means no annual fee and no monthly fee.";
  if (tile.slot === "wallet" && tile.reason === "none") body = "None of your cards can be priced for this shop yet.";

  if (tile.reason === "no_wallet" && !loggedIn) {
    return (
      <article className={`${SHELL} min-h-72 shadow-[0_1px_2px_rgba(21,36,51,0.04)] ring-1 ring-stone-200`}>
        <Badge>{title}</Badge>
        <p className="mt-6 text-sm leading-relaxed text-stone-600">Log into your account to see this option.</p>
        <div className="mt-auto flex flex-wrap gap-2 pt-6">
          <Link href={signInHref} className="inline-flex min-h-11 items-center rounded-xl bg-clay px-4 text-sm font-medium text-white hover:bg-clay-deep">
            Sign in
          </Link>
          <Link href={createHref} className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-medium text-stone-900 ring-1 ring-stone-300 hover:bg-stone-50">
            Create account
          </Link>
        </div>
      </article>
    );
  }

  if (tile.reason === "no_wallet") {
    return (
      <article className={`${SHELL} min-h-72 shadow-[0_1px_2px_rgba(21,36,51,0.04)] ring-1 ring-stone-200`}>
        <Badge>{title}</Badge>
        <p className="mt-6 text-sm leading-relaxed text-stone-600">Your wallet is empty. Add the cards you own and we will pick the best one for this shop.</p>
        <button type="button" onClick={onAddCards} className="mt-auto self-start rounded-xl bg-clay px-4 py-2.5 text-sm font-medium text-white hover:bg-clay-deep">
          Add cards to your wallet
        </button>
      </article>
    );
  }

  return (
    <article className={`${SHELL} min-h-72 shadow-[0_1px_2px_rgba(21,36,51,0.04)] ring-1 ring-stone-200`}>
      <Badge>{title}</Badge>
      <p className="mt-6 text-sm leading-relaxed text-stone-600">{body}</p>
    </article>
  );
}

function Badge({ children }: { children: string }) {
  return <span className="inline-flex self-start rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-medium tracking-wide text-stone-700">{children}</span>;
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
  if (gain === 0) return "£0.00 to gain by switching. This is already the best return.";
  return `You'd gain ${fmtPounds(gain)} on this purchase with the best overall card.`;
}

function feeLine(card: Card): string {
  const annual = card.annual_fee;
  const monthly = card.monthly_fee;
  if (annual === 0 && (monthly === undefined || monthly === 0)) return "No annual or monthly fee";
  const bits: string[] = [];
  if (annual === null) bits.push("annual fee unknown");
  else if (annual === 0) bits.push("no annual fee");
  else bits.push(`${fmtPounds(annual)} a year`);
  if (monthly === null) bits.push("monthly fee unknown");
  else if (typeof monthly === "number" && monthly > 0) bits.push(`${fmtPounds(monthly)} a month`);
  return `Card fee: ${bits.join(", ")}. Not taken off this purchase.`;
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
