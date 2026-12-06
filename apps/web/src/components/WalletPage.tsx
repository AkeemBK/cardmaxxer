"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Card, Merchant, Program } from "@engine";
import { useAccount } from "@/lib/account";
import { mergeCards, useCardEdits } from "@/lib/card-edits";
import { usePointValues } from "@/lib/point-values";
import { usePoints } from "@/lib/points";
import { usePromos } from "@/lib/promos";
import { capturePointValueSaved, capturePointsSaved, captureWalletAdd, captureWalletRemove } from "@/lib/analytics";
import { useWallet } from "@/lib/wallet";
import Wallet from "@/components/Wallet";

export default function WalletPage({ cards, programs, merchants }: { cards: Card[]; programs: Program[]; merchants: Merchant[] }) {
  const account = useAccount();
  const edits = useCardEdits();
  const cardsOnDevice = useMemo(() => mergeCards(cards, edits.drafts), [cards, edits.drafts]);
  const validIds = useMemo(() => new Set(cardsOnDevice.map((card) => card.id)), [cardsOnDevice]);
  const catalogue = useMemo(
    () => ({ merchantIds: new Set(merchants.map((merchant) => merchant.id)), cardIds: validIds }),
    [merchants, validIds],
  );
  const wallet = useWallet(validIds, account.email);
  const promos = usePromos(account.email, catalogue);
  const points = usePoints(account.email);
  const pointValues = usePointValues(account.email);
  const outOfSearch = useMemo(
    () => [...new Set([...edits.disabled, ...edits.archived])],
    [edits.disabled, edits.archived],
  );
  const [editing, setEditing] = useState(false);
  const ready = account.ready && wallet.ready && points.ready && edits.ready && pointValues.ready && promos.ready;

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
        else captureWalletRemove();
      }}
      onSaveBalance={(programId, next) => {
        points.setBalance(programId, next);
        capturePointsSaved();
      }}
      onSavePointValue={(programId, pence) => {
        pointValues.setValue(programId, pence);
        capturePointValueSaved();
      }}
      onResetPointValue={(programId) => {
        pointValues.setValue(programId, null);
        capturePointValueSaved();
      }}
      merchants={merchants}
      promos={promos.promos}
      today={promos.today}
      onSavePromo={promos.save}
      onRemovePromo={promos.remove}
      editing={editing}
      onEditingChange={setEditing}
    />
  );
}
