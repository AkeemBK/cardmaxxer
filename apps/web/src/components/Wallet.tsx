"use client";

import { useMemo, useState } from "react";
import type { Card } from "@engine";

type Props = {
  cards: Card[];
  ids: string[];
  toggle: (id: string) => void;
};

/** "Your cards": shows the ticked cards as chips, and a filterable checklist to edit them. */
export default function Wallet({ cards, ids, toggle }: Props) {
  const [editing, setEditing] = useState(false);
  const [filter, setFilter] = useState("");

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
    <section className="mb-8 rounded-xl border border-slate-200 bg-slate-50 p-4" aria-labelledby="wallet-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="wallet-title" className="font-semibold">
          Your cards {chosen.length > 0 && <span className="font-normal text-slate-500">({chosen.length})</span>}
        </h2>
        {chosen.length > 0 && (
          <button type="button" onClick={() => setEditing(!editing)} className="text-sm font-medium text-blue-700 underline">
            {editing ? "Done" : "Edit"}
          </button>
        )}
      </div>

      {chosen.length === 0 && !editing && (
        <div className="mt-1">
          <p className="text-sm text-slate-600">Tick the cards you own to see the best one from your wallet.</p>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
          >
            Add your cards
          </button>
        </div>
      )}

      {chosen.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {chosen.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => toggle(c.id)}
                aria-label={`Remove ${c.name}`}
                className="rounded-full bg-white px-3 py-1 text-sm ring-1 ring-slate-300 hover:ring-slate-400"
              >
                {c.name} <span aria-hidden className="ml-1 text-slate-400">×</span>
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
            id="card-filter"
            type="search"
            autoComplete="off"
            placeholder="Filter, e.g. amex or Monzo"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-200"
          />
          <div className="mt-3 max-h-80 overflow-y-auto rounded-lg border border-slate-200 bg-white">
            {byIssuer.length === 0 && <p className="p-3 text-sm text-slate-500">No cards match.</p>}
            {byIssuer.map(([issuer, list]) => (
              <fieldset key={issuer} className="border-b border-slate-100 px-3 py-2 last:border-b-0">
                <legend className="pt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{issuer}</legend>
                {list.map((c) => (
                  <label key={c.id} className="flex cursor-pointer items-center gap-3 py-1.5">
                    <input type="checkbox" checked={ids.includes(c.id)} onChange={() => toggle(c.id)} className="h-4 w-4 accent-slate-900" />
                    <span className="text-sm">{c.name}</span>
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <button type="button" onClick={() => setEditing(false)} className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">
            Done
          </button>
        </div>
      )}

      <p className="mt-3 text-xs text-slate-500">
        Saved only on this device. We never ask for card numbers. Clearing your browser data removes it.
      </p>
    </section>
  );
}
