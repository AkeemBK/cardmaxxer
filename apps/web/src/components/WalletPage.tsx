"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Card, Program } from "@engine";
import { useAccount } from "@/lib/account";
import { mergeCards, useCardEdits } from "@/lib/card-edits";
import { usePoints } from "@/lib/points";
import { capturePointsSaved, captureWalletAdd } from "@/lib/analytics";
import { useWallet } from "@/lib/wallet";
import Wallet from "@/components/Wallet";

export default function WalletPage({ cards, programs }: { cards: Card[]; programs: Program[] }) {
  const account = useAccount();
  const edits = useCardEdits();
  const cardsOnDevice = useMemo(() => mergeCards(cards, edits.drafts), [cards, edits.drafts]);
  const validIds = useMemo(() => new Set(cardsOnDevice.map((card) => card.id)), [cardsOnDevice]);
  const wallet = useWallet(validIds, account.email);
  const points = usePoints(account.email);
  const outOfSearch = useMemo(
    () => [...new Set([...edits.disabled, ...edits.archived])],
    [edits.disabled, edits.archived],
  );
  const [editing, setEditing] = useState(false);
  const ready = account.ready && wallet.ready && points.ready && edits.ready;

  if (!ready) {
    return <div className="h-80 animate-pulse rounded-3xl bg-white motion-reduce:animate-none" aria-hidden />;
  }

  if (!account.email) {
    return (
      <section className="rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6">
        <h1 className="text-3xl font-semibold tracking-tight">Your cards</h1>
        <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
        <p className="mt-4 text-base leading-relaxed text-stone-600">Sign up or log in to see your cards and enter points balances.</p>
        <Link
          href="/login?next=/wallet"
          className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep"
        >
          Sign up or log in
        </Link>
      </section>
    );
  }

  return (
    <Wallet
      cards={cardsOnDevice}
      programs={programs}
      ids={wallet.ids}
      balances={points.balances}
      hiddenIds={outOfSearch}
      toggle={(id) => {
        const adding = !wallet.ids.includes(id);
        wallet.toggle(id);
        if (adding) captureWalletAdd();
      }}
      onSaveBalance={(programId, next) => {
        points.setBalance(programId, next);
        capturePointsSaved();
      }}
      editing={editing}
      onEditingChange={setEditing}
    />
  );
}
