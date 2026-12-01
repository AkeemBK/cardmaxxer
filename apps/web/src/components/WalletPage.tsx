"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Card, Program } from "@engine";
import { useAccount } from "@/lib/account";
import { mergeCards, useCardEdits } from "@/lib/card-edits";
import { usePointValues } from "@/lib/point-values";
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
  const pointValues = usePointValues(account.email);
  const outOfSearch = useMemo(
    () => [...new Set([...edits.disabled, ...edits.archived])],
    [edits.disabled, edits.archived],
  );
  const [editing, setEditing] = useState(false);
  const ready = account.ready && wallet.ready && points.ready && edits.ready && pointValues.ready;

  if (!ready) {
    return (
      <div className="h-80 animate-pulse rounded-xl bg-stone-100 motion-reduce:animate-none" role="status" aria-live="polite">
        <p className="sr-only">Loading your cards</p>
      </div>
    );
  }

  if (!account.email) {
    return (
      <section>
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-stone-950">Your cards</h1>
        <p className="mt-4 max-w-md text-pretty text-lg leading-relaxed text-stone-700">Sign up or log in to see your cards and enter points balances.</p>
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
      pointValues={pointValues.values}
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
      onSavePointValue={(programId, pence) => pointValues.setValue(programId, pence)}
      onResetPointValue={(programId) => pointValues.setValue(programId, null)}
      editing={editing}
      onEditingChange={setEditing}
    />
  );
}
