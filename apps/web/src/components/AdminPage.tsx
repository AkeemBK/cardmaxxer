"use client";

import { useMemo } from "react";
import Link from "next/link";
import type { Card, Program } from "@engine";
import { useAccount } from "@/lib/account";
import { useAdmin } from "@/lib/admin";
import AdminCards from "@/components/AdminCards";
import { mergeCards, useCardEdits } from "@/lib/card-edits";
import { useUsage } from "@/lib/usage";
import { useWalletCharts, type ChartRow } from "@/lib/wallet-stats";

const USAGE_ROWS = [
  ["search_performed", "Searches"],
  ["card_recommended", "Recommendations shown"],
  ["wallet_card_added", "Cards added to a wallet"],
  ["points_saved", "Points balances saved"],
] as const;

function Bars({ rows }: { rows: ChartRow[] }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <ul className="mt-5 space-y-3">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium">{row.label}</span>
            <span className="shrink-0 tabular-nums text-stone-600">
              {row.count.toLocaleString("en-GB")} {row.count === 1 ? "account" : "accounts"}
            </span>
          </div>
          <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-stone-100" aria-hidden>
            <div
              className={`h-3 rounded-full bg-clay ${row.count > 0 ? "min-w-2" : ""}`}
              style={{ width: `${(row.count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function AdminPage({ cards, programs }: { cards: Card[]; programs: Program[] }) {
  const account = useAccount();
  const admin = useAdmin(account.email);
  const usage = useUsage();
  const edits = useCardEdits();
  const merged = useMemo(() => mergeCards(cards, edits.drafts), [cards, edits.drafts]);
  const validIds = useMemo(() => new Set(merged.map((card) => card.id)), [merged]);
  const walletCharts = useWalletCharts(validIds, programs);
  const ready = account.ready && admin.ready && usage.ready && edits.ready && walletCharts.ready;
  const charts = walletCharts.charts;

  if (!ready) {
    return <div className="h-80 animate-pulse rounded-3xl bg-white motion-reduce:animate-none" aria-hidden />;
  }

  if (!account.email) {
    return (
      <section className="rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6">
        <h1 className="text-3xl font-semibold tracking-tight">Admin</h1>
        <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
        <p className="mt-4 text-base leading-relaxed text-stone-600">Log in with an admin account to open this page.</p>
        <Link
          href="/login?next=/admin"
          className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep"
        >
          Sign up or log in
        </Link>
      </section>
    );
  }

  if (!admin.admin) {
    return (
      <section className="rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6">
        <h1 className="text-3xl font-semibold tracking-tight">Admin</h1>
        <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
        <p className="mt-4 text-base leading-relaxed text-stone-600">
          Signed in as {account.email}. This account is not an admin, so the usage numbers and the card list stay closed.
        </p>
        {process.env.NODE_ENV === "development" && (
          <button
            type="button"
            onClick={admin.grant}
            className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep"
          >
            Make this account an admin on this computer
          </button>
        )}
      </section>
    );
  }

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight">Admin</h1>
      <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
      <p className="mt-4 text-base leading-relaxed text-stone-600">Signed in as {account.email}.</p>

      <section className="mt-8 rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6" aria-labelledby="usage-title">
        <h2 id="usage-title" className="text-xl font-semibold tracking-tight">
          Usage on this browser
        </h2>
        <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
        <p className="mt-4 text-base leading-relaxed text-stone-600">
          Whole-site usage is not connected yet, so these numbers are only what happened in this browser. Other people&apos;s visits are not included.
        </p>
        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          {USAGE_ROWS.map(([key, label]) => (
            <div key={key} className="rounded-2xl bg-paper px-4 py-3 ring-1 ring-stone-200">
              <dt className="text-sm text-stone-600">{label}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">{usage.counts[key].toLocaleString("en-GB")}</dd>
            </div>
          ))}
        </dl>
      </section>

      {charts && (
        <>
          <section className="mt-8 rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6" aria-labelledby="wallet-size-title">
            <h2 id="wallet-size-title" className="text-xl font-semibold tracking-tight">
              Cards in each wallet
            </h2>
            <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
            <p className="mt-4 text-base leading-relaxed text-stone-600">
              {charts.accounts.toLocaleString("en-GB")} {charts.accounts === 1 ? "account is" : "accounts are"} saved on this browser.
              Each bar is how many of those accounts have that many cards. A wallet with 5 cards sits in the 5 bar. A wallet with more than 5 sits in 6 or more.
              Other people&apos;s accounts are not included.
            </p>
            <Bars rows={charts.sizes} />
          </section>

          <section className="mt-8 rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6" aria-labelledby="points-type-title">
            <h2 id="points-type-title" className="text-xl font-semibold tracking-tight">
              Points balances
            </h2>
            <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
            <p className="mt-4 text-base leading-relaxed text-stone-600">
              Each bar is how many accounts on this browser have a saved balance above zero for that points type.
              A saved zero is not counted, and a card with no saved number is not counted.
              Names come from the card data. American Express points are listed as Membership Rewards.
            </p>
            {charts.points.length === 0 ? (
              <p className="mt-4 text-sm text-stone-500">No points types are in the card data.</p>
            ) : (
              <Bars rows={charts.points} />
            )}
          </section>
        </>
      )}

      <AdminCards cards={cards} programs={programs} />
    </div>
  );
}
