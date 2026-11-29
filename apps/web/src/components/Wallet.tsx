"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Card } from "@engine";

type Props = {
  cards: Card[];
  ids: string[];
  toggle: (id: string) => void;
  editing: boolean;
  onEditingChange: (open: boolean) => void;
};

/** "Your cards": the ticked cards, and a filterable checklist to edit them. */
export default function Wallet({ cards, ids, toggle, editing, onEditingChange }: Props) {
  const [filter, setFilter] = useState("");
  const filterRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) filterRef.current?.focus();
  }, [editing]);

  const chosen = cards.filter((c) => ids.includes(c.id));

  const byIssuer = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const shown = cards.filter((c) => !q || `${c.name} ${c.issuer} ${c.network}`.toLowerCase().includes(q));
    const groups = new Map<string, Card[]>();
    for (const c of shown) {
      const issuer = (c.issuer ?? "Other").replace(/\s*\(.*\)$/, "");
      if (!groups.has(issuer)) groups.set(issuer, []);
      groups.get(issuer)!.push(c);
    }
    return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [cards, filter]);

  return (
    <section id="your-cards" className="scroll-mt-6 border-t border-stone-200 pt-5" aria-labelledby="wallet-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="wallet-title" className="text-sm font-medium text-stone-700">
          Your cards {chosen.length > 0 && <span className="font-normal text-stone-500">({chosen.length})</span>}
        </h2>
        {chosen.length > 0 && (
          <button type="button" onClick={() => onEditingChange(!editing)} className="text-sm font-medium text-stone-900 underline decoration-stone-300 underline-offset-4">
            {editing ? "Done" : "Edit"}
          </button>
        )}
      </div>

      {chosen.length === 0 && !editing && (
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          None saved yet.{" "}
          <button
            type="button"
            onClick={() => onEditingChange(true)}
            className="font-medium text-clay-ink underline decoration-clay/40 underline-offset-4"
          >
            Add your cards
          </button>{" "}
          once and they stay on this device.
        </p>
      )}

      {chosen.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {chosen.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => toggle(c.id)}
                aria-label={`Remove ${c.name}`}
                className="rounded-full bg-stone-50 px-3 py-1.5 text-sm ring-1 ring-stone-200 hover:ring-stone-400"
              >
                {c.name} <span aria-hidden className="ml-1 text-stone-500">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <div className="mt-4">
          <label htmlFor="card-filter" className="sr-only">
            Filter cards
          </label>
          <input
            ref={filterRef}
            id="card-filter"
            type="search"
            autoComplete="off"
            placeholder="Filter, e.g. amex or Monzo"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="w-full rounded-2xl border border-line bg-stone-50 px-4 py-3 text-base outline-none placeholder:text-stone-500 focus:border-stone-800 focus:bg-white focus:ring-4 focus:ring-stone-100"
          />
          <div className="mt-3 max-h-80 overflow-y-auto rounded-2xl border border-line bg-white">
            {byIssuer.length === 0 && <p className="p-3 text-sm text-stone-500">No cards match.</p>}
            {byIssuer.map(([issuer, list]) => (
              <fieldset key={issuer} className="border-b border-stone-100 px-3 py-2 last:border-b-0">
                <legend className="pt-1 text-xs font-semibold tracking-wide text-stone-500 uppercase">{issuer}</legend>
                {list.map((c) => (
                  <label key={c.id} className="flex cursor-pointer items-center gap-3 py-1.5">
                    <input type="checkbox" checked={ids.includes(c.id)} onChange={() => toggle(c.id)} className="h-4 w-4 accent-stone-900" />
                    <span className="text-sm">{c.name}</span>
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <button type="button" onClick={() => onEditingChange(false)} className="mt-3 rounded-xl bg-clay px-4 py-2.5 text-sm font-medium text-white hover:bg-clay-deep">
            Done
          </button>
        </div>
      )}

      <p className="mt-3 text-xs text-stone-500">Saved only on this device. We never ask for card numbers. Clearing your browser data removes it.</p>
    </section>
  );
}
